import Stripe from "stripe";
import { PlanTier } from "@/generated/prisma/enums";

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !/^(sk|rk)_test_.+$/.test(key)) {
    throw new Error("PMDeck demo requires a Stripe test key.");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

export function priceIdForPlan(plan: PlanTier): string {
  const priceId =
    plan === PlanTier.PRO
      ? process.env.STRIPE_PRICE_PRO
      : plan === PlanTier.TEAM
        ? process.env.STRIPE_PRICE_TEAM
        : null;
  if (!priceId) throw new Error(`No Stripe price configured for plan ${plan}.`);
  return priceId;
}

export function planForPriceId(priceId: string | null | undefined): PlanTier {
  if (priceId && priceId === process.env.STRIPE_PRICE_PRO) return PlanTier.PRO;
  if (priceId && priceId === process.env.STRIPE_PRICE_TEAM) return PlanTier.TEAM;
  return PlanTier.FREE;
}

export interface SubscriptionState {
  plan: PlanTier;
  status: string;
  stripeSubscriptionId: string;
  currentPeriodEnd: Date | null;
}

/**
 * Pure mapping from a Stripe subscription object to our Subscription row
 * state. Newer Stripe API versions expose current_period_end on the
 * subscription item rather than the subscription itself — both are handled.
 */
export function subscriptionStateFromStripe(
  subscription: Stripe.Subscription,
): SubscriptionState {
  const item = subscription.items?.data?.[0];
  const priceId = item?.price?.id ?? null;
  const periodEndSeconds =
    (item as { current_period_end?: number } | undefined)?.current_period_end ??
    (subscription as unknown as { current_period_end?: number }).current_period_end ??
    null;
  return {
    plan: planForPriceId(priceId),
    status: subscription.status,
    stripeSubscriptionId: subscription.id,
    currentPeriodEnd: periodEndSeconds ? new Date(periodEndSeconds * 1000) : null,
  };
}

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}
