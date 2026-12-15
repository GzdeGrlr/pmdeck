import { NextRequest } from "next/server";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe, subscriptionStateFromStripe } from "@/lib/stripe";
import { audit } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction } from "@/generated/prisma/enums";

export const runtime = "nodejs";

/**
 * Stripe webhook — the ONLY writer of Subscription plan/status. Signature is
 * verified against the raw request body before anything is trusted.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    logger.error("stripe_webhook_unconfigured", null);
    return Response.json({ error: "Webhook not configured." }, { status: 500 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return Response.json({ error: "Missing signature." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const rawBody = await req.text();
    event = await getStripe().webhooks.constructEventAsync(rawBody, signature, secret);
  } catch (error) {
    logger.error("stripe_webhook_bad_signature", error);
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  if (event.livemode !== false) {
    return Response.json({ error: "Only Stripe test events are accepted." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const workspaceId =
          session.metadata?.workspaceId ?? session.client_reference_id;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id;
        if (workspaceId && subscriptionId) {
          const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
          await applySubscriptionState(workspaceId, subscription);
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const workspaceId = await resolveWorkspaceId(subscription);
        if (workspaceId) {
          await applySubscriptionState(workspaceId, subscription);
        }
        break;
      }
      default:
        break;
    }
    return Response.json({ received: true });
  } catch (error) {
    logger.error("stripe_webhook_handler_error", error, { eventType: event.type });
    // 500 → Stripe retries the delivery.
    return Response.json({ error: "Webhook handler failed." }, { status: 500 });
  }
}

async function resolveWorkspaceId(
  subscription: Stripe.Subscription,
): Promise<string | null> {
  if (subscription.metadata?.workspaceId) return subscription.metadata.workspaceId;
  const bySubId = await prisma.subscription.findUnique({
    where: { stripeSubscriptionId: subscription.id },
    select: { workspaceId: true },
  });
  if (bySubId) return bySubId.workspaceId;
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer?.id;
  if (!customerId) return null;
  const byCustomer = await prisma.subscription.findUnique({
    where: { stripeCustomerId: customerId },
    select: { workspaceId: true },
  });
  return byCustomer?.workspaceId ?? null;
}

async function applySubscriptionState(
  workspaceId: string,
  subscription: Stripe.Subscription,
): Promise<void> {
  const state = subscriptionStateFromStripe(subscription);
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer?.id;

  const existing = await prisma.subscription.findUnique({ where: { workspaceId } });
  await prisma.subscription.upsert({
    where: { workspaceId },
    create: {
      workspaceId,
      plan: state.plan,
      status: state.status,
      stripeCustomerId: customerId ?? null,
      stripeSubscriptionId: state.stripeSubscriptionId,
      currentPeriodEnd: state.currentPeriodEnd,
    },
    update: {
      plan: state.plan,
      status: state.status,
      ...(customerId ? { stripeCustomerId: customerId } : {}),
      stripeSubscriptionId: state.stripeSubscriptionId,
      currentPeriodEnd: state.currentPeriodEnd,
    },
  });

  if (existing?.plan !== state.plan || existing?.status !== state.status) {
    await audit({
      workspaceId,
      action: AuditAction.SUBSCRIPTION_CHANGE,
      metadata: {
        plan: state.plan,
        status: state.status,
        previousPlan: existing?.plan ?? null,
      },
    });
  }
}
