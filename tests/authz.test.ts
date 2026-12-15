import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    membership: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
  },
}));

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  HttpError,
  getDefaultWorkspace,
  effectivePlan,
  requireUser,
  requireWorkspaceMember,
} from "@/lib/authz";
import { PlanTier, Role } from "@/generated/prisma/enums";
import type { Subscription } from "@/generated/prisma/client";

const mockedAuth = vi.mocked(auth);
const mockedFindUnique = vi.mocked(prisma.membership.findUnique);

function subscription(overrides: Partial<Subscription>): Subscription {
  return {
    id: "sub_1",
    workspaceId: "ws_1",
    plan: PlanTier.PRO,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    status: "active",
    currentPeriodEnd: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("effectivePlan", () => {
  it("returns FREE with no subscription row", () => {
    expect(effectivePlan(null)).toBe(PlanTier.FREE);
  });

  it("keeps paid access for active, trialing, and past_due", () => {
    for (const status of ["active", "trialing", "past_due"]) {
      expect(effectivePlan(subscription({ status }))).toBe(PlanTier.PRO);
    }
  });

  it("drops to FREE for dead subscriptions", () => {
    for (const status of ["canceled", "unpaid", "incomplete_expired"]) {
      expect(effectivePlan(subscription({ status }))).toBe(PlanTier.FREE);
    }
  });
});

describe("requireUser", () => {
  it("throws 401 when signed out", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedAuth.mockResolvedValue(null as any);
    await expect(requireUser()).rejects.toMatchObject({ status: 401 });
  });

  it("returns the user id when signed in", async () => {
    mockedAuth.mockResolvedValue({
      user: { id: "u1", email: "a@b.com", name: "A" },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
    await expect(requireUser()).resolves.toMatchObject({ userId: "u1" });
  });
});

describe("requireWorkspaceMember", () => {
  beforeEach(() => {
    mockedFindUnique.mockReset();
  });

  function membership(role: Role, sub: Subscription | null) {
    return {
      id: "m1",
      userId: "u1",
      workspaceId: "ws_1",
      role,
      createdAt: new Date(),
      workspace: {
        id: "ws_1",
        name: "Test",
        dataRetentionDays: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        subscription: sub,
      },
    };
  }

  it("selects a joined workspace and ignores a stale preference after removal", async () => {
    const own = membership(Role.OWNER, null);
    const team = {
      ...membership(Role.MEMBER, null),
      workspaceId: "team",
      workspace: { ...own.workspace, id: "team", subscription: subscription({ plan: PlanTier.TEAM }) },
    };
    const list = vi.mocked(prisma.membership.findMany);
    list.mockResolvedValueOnce([own, team]).mockResolvedValueOnce([own]);
    const active = await getDefaultWorkspace("u1", "team");
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "u1" } }));
    expect(active.workspace.id).toBe("team");
    expect(active.plan).toBe(PlanTier.TEAM);
    const fallback = await getDefaultWorkspace("u1", "team");
    expect(fallback.workspace.id).toBe("ws_1");
    expect(fallback.workspaces).toHaveLength(1);
  });

  it("throws 404 (not 403) for non-members so ids can't be probed", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedFindUnique.mockResolvedValue(null as any);
    await expect(requireWorkspaceMember("u1", "ws_other")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("throws 403 when the role is below minRole", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedFindUnique.mockResolvedValue(membership(Role.MEMBER, null) as any);
    await expect(
      requireWorkspaceMember("u1", "ws_1", Role.ADMIN),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("allows OWNER through an ADMIN gate and resolves the effective plan", async () => {
    mockedFindUnique.mockResolvedValue(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      membership(Role.OWNER, subscription({ plan: PlanTier.TEAM })) as any,
    );
    const result = await requireWorkspaceMember("u1", "ws_1", Role.ADMIN);
    expect(result.plan).toBe(PlanTier.TEAM);
    expect(result.workspace.id).toBe("ws_1");
  });

  it("treats a canceled subscription as FREE", async () => {
    mockedFindUnique.mockResolvedValue(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      membership(Role.OWNER, subscription({ status: "canceled" })) as any,
    );
    const result = await requireWorkspaceMember("u1", "ws_1");
    expect(result.plan).toBe(PlanTier.FREE);
  });

  it("uses an HttpError with a usable status", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    mockedFindUnique.mockResolvedValue(null as any);
    try {
      await requireWorkspaceMember("u1", "ws_1");
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
    }
  });
});
