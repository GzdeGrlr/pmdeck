import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { getStripe, priceIdForPlan, appUrl } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { PlanTier, Role } from "@/generated/prisma/enums";

export const runtime = "nodejs";

const bodySchema = z.object({
  workspaceId: z.string().min(1),
  plan: z.enum([PlanTier.PRO, PlanTier.TEAM]),
});

export async function POST(req: NextRequest) {
  try {
    const { userId, email } = await requireUser();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId, plan } = parsed.data;

    // Billing changes require admin rights on the workspace.
    const { workspace } = await requireWorkspaceMember(userId, workspaceId, Role.ADMIN);

    const stripe = getStripe();
    let subscription = await prisma.subscription.findUnique({
      where: { workspaceId },
    });
    if (!subscription) {
      subscription = await prisma.subscription.create({ data: { workspaceId } });
    }

    let customerId = subscription.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: email ?? undefined,
        name: workspace.name,
        metadata: { workspaceId },
      });
      customerId = customer.id;
      await prisma.subscription.update({
        where: { workspaceId },
        data: { stripeCustomerId: customerId },
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: workspaceId,
      line_items: [{ price: priceIdForPlan(plan), quantity: 1 }],
      allow_promotion_codes: true,
      success_url: `${appUrl()}/settings/billing?checkout=success`,
      cancel_url: `${appUrl()}/settings/billing?checkout=canceled`,
      metadata: { workspaceId },
      subscription_data: { metadata: { workspaceId } },
    });

    if (!session.url) throw new HttpError(500, "Stripe didn't return a checkout URL.");
    return Response.json({ url: session.url });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    logger.error("checkout_route_error", error);
    return Response.json(
      { error: "Couldn't start checkout. Please try again." },
      { status: 500 },
    );
  }
}
