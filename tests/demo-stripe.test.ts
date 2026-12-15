import { afterEach, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { getStripe } from "@/lib/stripe";
import { POST } from "@/app/api/webhooks/stripe/route";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/audit", () => ({ audit: vi.fn() }));

afterEach(() => vi.unstubAllEnvs());

it("only permits Stripe test credentials, even after client initialization", () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  expect(getStripe()).toBeDefined();
  for (const key of ["sk_live_fixture", "rk_live_fixture", "", "invalid"]) {
    vi.stubEnv("STRIPE_SECRET_KEY", key);
    expect(() => getStripe()).toThrow("test key");
  }
});

it.each([true, false])("checks signed Stripe event livemode=%s", async (livemode) => {
  const secret = "whsec_fixture";
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  const payload = JSON.stringify({ id: "evt_fixture", type: "customer.created", livemode });
  const signature = getStripe().webhooks.generateTestHeaderString({ payload, secret });
  const res = await POST(new Request("http://localhost/api/webhooks/stripe", {
    method: "POST", body: payload, headers: { "stripe-signature": signature },
  }) as NextRequest);
  expect(res.status).toBe(livemode ? 400 : 200);
  if (livemode) expect((await res.json()).error).toContain("test events");
});
