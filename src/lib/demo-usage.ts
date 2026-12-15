import { HttpError } from "@/lib/authz";
import { sha256 } from "@/lib/crypto";
import { DEMO } from "@/lib/demo";
import { prisma } from "@/lib/prisma";

function counters(userId: string, now: Date) {
  const month = now.toISOString().slice(0, 7);
  return { account: `${month}:user:${sha256(userId)}`, site: `${month}:site` };
}

export async function getDemoUsage(userId: string, now = new Date()) {
  const { account, site } = counters(userId, now);
  const rows = await prisma.demoUsage.findMany({ where: { id: { in: [account, site] } } });
  const used = rows.find((row) => row.id === account)?.requests ?? 0;
  const total = rows.find((row) => row.id === site)?.requests ?? 0;
  return { used, siteExhausted: total >= DEMO.perSite };
}

/**
 * Reserve before contacting the provider. Atomic increments serialize competing
 * requests, and throwing rolls back both counters. Don't keep a transaction
 * open while streaming or refund a request that may have incurred a charge.
 */
export async function reserveDemoRequest(userId: string, now = new Date()) {
  const { account, site } = counters(userId, now);
  await prisma.$transaction(async (tx) => {
    async function increment(id: string) {
      const row = await tx.demoUsage.upsert({
        where: { id },
        create: { id, requests: 1 },
        update: { requests: { increment: 1 } },
      });
      return row.requests;
    }

    if (await increment(account) > DEMO.perAccount) {
      throw new HttpError(429, "You’ve used this month’s AI requests. Explore the free examples on the homepage.");
    }
    if (await increment(site) > DEMO.perSite) {
      throw new HttpError(429, "The demo has reached its monthly AI limit. The homepage examples are still available.");
    }
  });
}
