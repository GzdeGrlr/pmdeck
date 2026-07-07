import { beforeAll, describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { planForPriceId, subscriptionStateFromStripe } from "@/lib/stripe";
import { PlanTier } from "@/generated/prisma/enums";

const PRICE_PRO = "price_pro_test";
const PRICE_TEAM = "price_team_test";

beforeAll(() => {
  process.env.STRIPE_PRICE_PRO = PRICE_PRO;
  process.env.STRIPE_PRICE_TEAM = PRICE_TEAM;
});

function stripeSubscription(options: {
  priceId: string;
  status: string;
  itemPeriodEnd?: number;
  topLevelPeriodEnd?: number;
}): Stripe.Subscription {
  return {
    id: "sub_123",
    status: options.status,
    customer: "cus_123",
    items: {
      data: [
        {
          price: { id: options.priceId },
          ...(options.itemPeriodEnd
            ? { current_period_end: options.itemPeriodEnd }
            : {}),
        },
      ],
    },
    ...(options.topLevelPeriodEnd
      ? { current_period_end: options.topLevelPeriodEnd }
      : {}),
  } as unknown as Stripe.Subscription;
}

describe("planForPriceId", () => {
  it("maps configured price ids to plans", () => {
    expect(planForPriceId(PRICE_PRO)).toBe(PlanTier.PRO);
    expect(planForPriceId(PRICE_TEAM)).toBe(PlanTier.TEAM);
  });

  it("falls back to FREE for unknown or missing prices", () => {
    expect(planForPriceId("price_unknown")).toBe(PlanTier.FREE);
    expect(planForPriceId(null)).toBe(PlanTier.FREE);
    expect(planForPriceId(undefined)).toBe(PlanTier.FREE);
  });
});

describe("subscriptionStateFromStripe", () => {
  it("maps an active Pro subscription", () => {
    const state = subscriptionStateFromStripe(
      stripeSubscription({
        priceId: PRICE_PRO,
        status: "active",
        itemPeriodEnd: 1_800_000_000,
      }),
    );
    expect(state.plan).toBe(PlanTier.PRO);
    expect(state.status).toBe("active");
    expect(state.stripeSubscriptionId).toBe("sub_123");
    expect(state.currentPeriodEnd).toEqual(new Date(1_800_000_000 * 1000));
  });

  it("maps a canceled Team subscription (plan preserved, status carries the truth)", () => {
    const state = subscriptionStateFromStripe(
      stripeSubscription({ priceId: PRICE_TEAM, status: "canceled" }),
    );
    expect(state.plan).toBe(PlanTier.TEAM);
    expect(state.status).toBe("canceled");
    expect(state.currentPeriodEnd).toBeNull();
  });

  it("reads current_period_end from the top level on older API shapes", () => {
    const state = subscriptionStateFromStripe(
      stripeSubscription({
        priceId: PRICE_PRO,
        status: "past_due",
        topLevelPeriodEnd: 1_900_000_000,
      }),
    );
    expect(state.currentPeriodEnd).toEqual(new Date(1_900_000_000 * 1000));
    expect(state.status).toBe("past_due");
  });

  it("maps an unknown price to FREE so a bad config can't grant paid access", () => {
    const state = subscriptionStateFromStripe(
      stripeSubscription({ priceId: "price_hacked", status: "active" }),
    );
    expect(state.plan).toBe(PlanTier.FREE);
  });
});
