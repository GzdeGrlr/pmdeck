import { prisma } from "@/lib/prisma";
import { UsageKind } from "@/generated/prisma/enums";
import { currentMonthStart } from "@/lib/plans";

/**
 * DB-backed sliding-window rate limiting over UsageEvent rows.
 * GENERATION_ATTEMPT counts every request (abuse protection);
 * GENERATION counts only successes (monthly plan quota).
 * Works on serverless (no shared memory needed); swap for Redis at scale.
 */

export const LIMITS = {
  perUserPerMinute: 6,
  perWorkspacePerMinute: 20,
  /** Abuse cooldown: repeated generation attempts in a short burst. */
  perUserPer5Minutes: 15,
} as const;

export type RateLimitResult =
  | { ok: true }
  | { ok: false; reason: string; retryAfterSeconds: number };

export async function checkGenerationRateLimit(
  userId: string,
  workspaceId: string,
): Promise<RateLimitResult> {
  const now = Date.now();
  const oneMinuteAgo = new Date(now - 60_000);
  const fiveMinutesAgo = new Date(now - 300_000);

  const [userLastMinute, workspaceLastMinute, userLast5Minutes] =
    await Promise.all([
      prisma.usageEvent.count({
        where: {
          userId,
          kind: UsageKind.GENERATION_ATTEMPT,
          createdAt: { gte: oneMinuteAgo },
        },
      }),
      prisma.usageEvent.count({
        where: {
          workspaceId,
          kind: UsageKind.GENERATION_ATTEMPT,
          createdAt: { gte: oneMinuteAgo },
        },
      }),
      prisma.usageEvent.count({
        where: {
          userId,
          kind: UsageKind.GENERATION_ATTEMPT,
          createdAt: { gte: fiveMinutesAgo },
        },
      }),
    ]);

  if (userLast5Minutes >= LIMITS.perUserPer5Minutes) {
    return {
      ok: false,
      reason:
        "Too many generation attempts in a short time. Please take a short break and try again.",
      retryAfterSeconds: 300,
    };
  }
  if (userLastMinute >= LIMITS.perUserPerMinute) {
    return {
      ok: false,
      reason: "You're generating too quickly. Please wait a minute.",
      retryAfterSeconds: 60,
    };
  }
  if (workspaceLastMinute >= LIMITS.perWorkspacePerMinute) {
    return {
      ok: false,
      reason: "This workspace is generating too quickly. Please wait a minute.",
      retryAfterSeconds: 60,
    };
  }
  return { ok: true };
}

export async function recordGenerationAttempt(
  userId: string,
  workspaceId: string,
): Promise<void> {
  await prisma.usageEvent.create({
    data: { userId, workspaceId, kind: UsageKind.GENERATION_ATTEMPT },
  });
}

export async function recordGeneration(
  userId: string,
  workspaceId: string,
): Promise<void> {
  await prisma.usageEvent.create({
    data: { userId, workspaceId, kind: UsageKind.GENERATION },
  });
}

/** Successful generations counted against this month's plan quota. */
export async function generationsUsedThisMonth(
  workspaceId: string,
): Promise<number> {
  return prisma.usageEvent.count({
    where: {
      workspaceId,
      kind: UsageKind.GENERATION,
      createdAt: { gte: currentMonthStart() },
    },
  });
}
