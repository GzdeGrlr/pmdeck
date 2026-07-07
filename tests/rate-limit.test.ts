import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    usageEvent: {
      count: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/prisma";
import {
  LIMITS,
  checkGenerationRateLimit,
  generationsUsedThisMonth,
  recordGeneration,
} from "@/lib/rate-limit";
import { UsageKind } from "@/generated/prisma/enums";

const mockedCount = vi.mocked(prisma.usageEvent.count);
const mockedCreate = vi.mocked(prisma.usageEvent.create);

/** count() is called as [userLastMinute, workspaceLastMinute, userLast5Minutes]. */
function primeCounts(user1m: number, ws1m: number, user5m: number) {
  mockedCount.mockReset();
  mockedCount
    .mockResolvedValueOnce(user1m)
    .mockResolvedValueOnce(ws1m)
    .mockResolvedValueOnce(user5m);
}

describe("checkGenerationRateLimit", () => {
  beforeEach(() => {
    mockedCount.mockReset();
  });

  it("allows requests under every window", async () => {
    primeCounts(0, 0, 0);
    await expect(checkGenerationRateLimit("u1", "ws1")).resolves.toEqual({
      ok: true,
    });
  });

  it("blocks after the per-user per-minute limit", async () => {
    primeCounts(LIMITS.perUserPerMinute, 0, LIMITS.perUserPerMinute);
    const result = await checkGenerationRateLimit("u1", "ws1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.retryAfterSeconds).toBe(60);
  });

  it("blocks after the per-workspace per-minute limit", async () => {
    primeCounts(0, LIMITS.perWorkspacePerMinute, 0);
    const result = await checkGenerationRateLimit("u1", "ws1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.retryAfterSeconds).toBe(60);
  });

  it("triggers the 5-minute abuse cooldown first", async () => {
    primeCounts(LIMITS.perUserPerMinute, 0, LIMITS.perUserPer5Minutes);
    const result = await checkGenerationRateLimit("u1", "ws1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.retryAfterSeconds).toBe(300);
  });

  it("stays under the boundary by one", async () => {
    primeCounts(
      LIMITS.perUserPerMinute - 1,
      LIMITS.perWorkspacePerMinute - 1,
      LIMITS.perUserPer5Minutes - 1,
    );
    await expect(checkGenerationRateLimit("u1", "ws1")).resolves.toEqual({
      ok: true,
    });
  });
});

describe("usage recording", () => {
  it("records successful generations with the GENERATION kind", async () => {
    mockedCreate.mockReset();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedCreate.mockResolvedValue({} as any);
    await recordGeneration("u1", "ws1");
    expect(mockedCreate).toHaveBeenCalledWith({
      data: { userId: "u1", workspaceId: "ws1", kind: UsageKind.GENERATION },
    });
  });

  it("counts only GENERATION events for the monthly quota", async () => {
    mockedCount.mockReset();
    mockedCount.mockResolvedValue(7);
    await expect(generationsUsedThisMonth("ws1")).resolves.toBe(7);
    const where = mockedCount.mock.calls[0]![0]!.where!;
    expect(where.kind).toBe(UsageKind.GENERATION);
    expect(where.workspaceId).toBe("ws1");
  });
});
