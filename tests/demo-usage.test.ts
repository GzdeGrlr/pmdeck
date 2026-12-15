import { beforeEach, expect, it, vi } from "vitest";

const { upsert, findMany } = vi.hoisted(() => ({
  upsert: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    demoUsage: { findMany },
    $transaction: (work: (tx: unknown) => Promise<void>) =>
      work({ demoUsage: { upsert } }),
  },
}));

import { getDemoUsage, reserveDemoRequest } from "@/lib/demo-usage";
import { sha256 } from "@/lib/crypto";

const december = new Date("2026-12-31T23:59:59Z");
const january = new Date("2027-01-01T00:00:00Z");

beforeEach(() => {
  upsert.mockReset();
  findMany.mockReset();
});

it("reserves the final account and site slots with atomic increments", async () => {
  upsert.mockResolvedValueOnce({ requests: 3 }).mockResolvedValueOnce({ requests: 30 });
  await reserveDemoRequest("alice", december);
  const ids = upsert.mock.calls.map(([args]) => args.where.id);
  expect(ids).toEqual([`2026-12:user:${sha256("alice")}`, "2026-12:site"]);
  for (const [args] of upsert.mock.calls) {
    expect(args.update).toEqual({ requests: { increment: 1 } });
    expect(args.create).toEqual({ id: args.where.id, requests: 1 });
  }
});

it("stops at the account cap without touching the site counter", async () => {
  upsert.mockResolvedValueOnce({ requests: 4 });
  await expect(reserveDemoRequest("alice", december)).rejects.toMatchObject({ status: 429 });
  expect(upsert).toHaveBeenCalledTimes(1);
});

it("rejects the transaction when a new account exceeds the site cap", async () => {
  upsert.mockResolvedValueOnce({ requests: 1 }).mockResolvedValueOnce({ requests: 31 });
  await expect(reserveDemoRequest("bob", december)).rejects.toMatchObject({ status: 429 });
});

it("uses a fresh pair of counters at midnight UTC and reports the shared limit", async () => {
  findMany.mockResolvedValueOnce([{ id: "2026-12:site", requests: 30 }]).mockResolvedValueOnce([]);
  expect(await getDemoUsage("alice", december)).toEqual({ used: 0, siteExhausted: true });
  expect(await getDemoUsage("alice", january)).toEqual({ used: 0, siteExhausted: false });
  expect(findMany.mock.calls[1][0].where.id.in).toEqual([
    `2027-01:user:${sha256("alice")}`, "2027-01:site",
  ]);
});
