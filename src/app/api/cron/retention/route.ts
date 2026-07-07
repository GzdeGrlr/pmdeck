import { createHash, timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";
import { purgeAllExpired } from "@/lib/retention";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Constant-time comparison (hashes first so lengths never leak). */
function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

/**
 * Vercel Cron target (vercel.json → crons). Protected by CRON_SECRET —
 * Vercel sends it as `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await purgeAllExpired();
    return Response.json({ ok: true, ...result });
  } catch (error) {
    logger.error("retention_cron_failed", error);
    return Response.json({ error: "Retention purge failed." }, { status: 500 });
  }
}
