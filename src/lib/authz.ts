import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { PlanTier, Role } from "@/generated/prisma/enums";
import type { Subscription } from "@/generated/prisma/client";

/** Error carrying an HTTP status — route handlers map it straight to a response. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export async function requireUser() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new HttpError(401, "You must be signed in.");
  }
  return {
    userId,
    email: session.user?.email ?? null,
    name: session.user?.name ?? null,
  };
}

const ROLE_RANK: Record<Role, number> = {
  [Role.MEMBER]: 0,
  [Role.ADMIN]: 1,
  [Role.OWNER]: 2,
};

/**
 * Central tenancy check: the user must be a member of the workspace (with at
 * least `minRole`). Non-members get a 404 (not 403) so workspace ids can't be
 * probed. Returns the membership, workspace, and effective plan in one query.
 */
export async function requireWorkspaceMember(
  userId: string,
  workspaceId: string,
  minRole: Role = Role.MEMBER,
) {
  const membership = await prisma.membership.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
    include: { workspace: { include: { subscription: true } } },
  });
  if (!membership) {
    throw new HttpError(404, "Workspace not found.");
  }
  if (ROLE_RANK[membership.role] < ROLE_RANK[minRole]) {
    throw new HttpError(403, "You don't have permission to do that.");
  }
  const { subscription, ...workspace } = membership.workspace;
  return {
    membership,
    workspace,
    plan: effectivePlan(subscription),
  };
}

/**
 * A paid plan only counts while Stripe says the subscription is alive.
 * `past_due` keeps access during the dunning grace window; anything else
 * (canceled, unpaid, incomplete_expired) drops the workspace to FREE.
 */
export function effectivePlan(subscription: Subscription | null): PlanTier {
  if (!subscription || subscription.plan === PlanTier.FREE) {
    return PlanTier.FREE;
  }
  const alive = ["active", "trialing", "past_due"].includes(subscription.status);
  return alive ? subscription.plan : PlanTier.FREE;
}

/** Only select from current memberships. A stale preference falls back to the oldest. */
export async function getDefaultWorkspace(userId: string, preferredId?: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { workspace: { include: { subscription: true } } },
  });
  const membership = memberships.find((m) => m.workspaceId === preferredId) ?? memberships[0];
  if (!membership) {
    throw new HttpError(404, "No workspace found for this account.");
  }
  const { subscription, ...workspace } = membership.workspace;
  return {
    membership,
    workspace,
    plan: effectivePlan(subscription),
    workspaces: memberships.map(({ workspace: { id, name } }) => ({ id, name })),
  };
}
