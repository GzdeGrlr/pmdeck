import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { limitsFor, withinMemberLimit } from "@/lib/plans";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction, Role } from "@/generated/prisma/enums";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    if (!workspaceId) throw new HttpError(400, "workspaceId is required.");
    await requireWorkspaceMember(userId, workspaceId);

    const members = await prisma.membership.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
    });
    return Response.json({ members });
  } catch (error) {
    return errorResponse(error);
  }
}

const inviteSchema = z.object({
  workspaceId: z.string().min(1),
  email: z.email().max(254),
  role: z.enum([Role.ADMIN, Role.MEMBER]).default(Role.MEMBER),
});

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const parsed = inviteSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId, email, role } = parsed.data;

    const { plan } = await requireWorkspaceMember(userId, workspaceId, Role.ADMIN);

    // Plan gate: member seats (Free/Pro are single-seat).
    const memberCount = await prisma.membership.count({ where: { workspaceId } });
    if (!withinMemberLimit(plan, memberCount)) {
      throw new HttpError(
        403,
        limitsFor(plan).maxMembers === 1
          ? "Shared workspaces are available on the Team plan. Upgrade to invite teammates."
          : `The ${limitsFor(plan).label} plan allows up to ${limitsFor(plan).maxMembers} members.`,
      );
    }

    const invitee = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (!invitee) {
      throw new HttpError(
        404,
        "No PM Copilot account with that email. Ask them to sign in with Google first, then invite them.",
      );
    }

    const existing = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: invitee.id, workspaceId } },
    });
    if (existing) {
      throw new HttpError(409, "That person is already a member of this workspace.");
    }

    const membership = await prisma.membership.create({
      data: { userId: invitee.id, workspaceId, role },
      include: { user: { select: { id: true, name: true, email: true, image: true } } },
    });
    await audit({
      workspaceId,
      userId,
      action: AuditAction.MEMBER_INVITE,
      metadata: { invitedUserId: invitee.id, role },
      ip: clientIp(req.headers),
    });
    return Response.json({ member: membership }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

const removeSchema = z.object({
  workspaceId: z.string().min(1),
  memberUserId: z.string().min(1),
});

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const parsed = removeSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId, memberUserId } = parsed.data;

    await requireWorkspaceMember(userId, workspaceId, Role.ADMIN);

    const target = await prisma.membership.findUnique({
      where: { userId_workspaceId: { userId: memberUserId, workspaceId } },
    });
    if (!target) throw new HttpError(404, "Member not found.");
    if (target.role === Role.OWNER) {
      throw new HttpError(403, "The workspace owner can't be removed.");
    }

    await prisma.membership.delete({ where: { id: target.id } });
    await audit({
      workspaceId,
      userId,
      action: AuditAction.MEMBER_REMOVE,
      metadata: { removedUserId: memberUserId },
      ip: clientIp(req.headers),
    });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  logger.error("members_route_error", error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
