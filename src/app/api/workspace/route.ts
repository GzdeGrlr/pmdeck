import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction, Role } from "@/generated/prisma/enums";

export const runtime = "nodejs";

const patchSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1).max(120).optional(),
  // null = keep forever; otherwise purge data older than N days (min 1, max 3650)
  dataRetentionDays: z.number().int().min(1).max(3650).nullable().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId, name, dataRetentionDays } = parsed.data;

    await requireWorkspaceMember(userId, workspaceId, Role.ADMIN);

    const workspace = await prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(dataRetentionDays !== undefined ? { dataRetentionDays } : {}),
      },
    });
    await audit({
      workspaceId,
      userId,
      action: AuditAction.SETTINGS_CHANGE,
      metadata: {
        ...(name !== undefined ? { name } : {}),
        ...(dataRetentionDays !== undefined ? { dataRetentionDays } : {}),
      },
      ip: clientIp(req.headers),
    });
    return Response.json({ workspace });
  } catch (error) {
    return errorResponse(error);
  }
}

const deleteSchema = z.object({
  workspaceId: z.string().min(1),
  // "data": purge documents + outputs, keep the workspace.
  // "workspace": delete the workspace and everything in it.
  scope: z.enum(["data", "workspace"]),
  // Client-side confirmation: the user must type the workspace name.
  confirmName: z.string().min(1),
});

export async function DELETE(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const parsed = deleteSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId, scope, confirmName } = parsed.data;

    // Destructive actions are owner-only.
    const { workspace } = await requireWorkspaceMember(userId, workspaceId, Role.OWNER);
    if (confirmName.trim() !== workspace.name) {
      throw new HttpError(400, "Confirmation name doesn't match the workspace name.");
    }

    const ip = clientIp(req.headers);

    if (scope === "data") {
      const [documents, outputs] = await prisma.$transaction([
        prisma.document.deleteMany({ where: { workspaceId } }),
        prisma.generatedOutput.deleteMany({ where: { workspaceId } }),
      ]);
      await audit({
        workspaceId,
        userId,
        action: AuditAction.DATA_DELETE,
        metadata: {
          kind: "all_content",
          documents: documents.count,
          outputs: outputs.count,
        },
        ip,
      });
      return Response.json({
        ok: true,
        deleted: { documents: documents.count, outputs: outputs.count },
      });
    }

    // Cancel any live Stripe subscription first — the Subscription row cascades
    // away with the workspace, and Stripe would otherwise keep billing a
    // customer we can no longer resolve from webhook events.
    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId },
    });
    if (
      subscription?.stripeSubscriptionId &&
      ["active", "trialing", "past_due"].includes(subscription.status)
    ) {
      try {
        await getStripe().subscriptions.cancel(subscription.stripeSubscriptionId);
      } catch (error) {
        // Already gone on Stripe's side is fine; anything else must block the
        // delete or the customer keeps paying for a workspace that no longer exists.
        const code = (error as { code?: string })?.code;
        if (code !== "resource_missing") {
          logger.error("workspace_delete_stripe_cancel_failed", error, {
            workspaceId,
          });
          throw new HttpError(
            502,
            "Couldn't cancel the billing subscription, so the workspace was not deleted. Please try again.",
          );
        }
      }
    }

    // Full workspace delete — cascades all rows (including audit logs), so
    // the event is recorded via the structured logger instead.
    await prisma.workspace.delete({ where: { id: workspaceId } });
    logger.info("workspace_deleted", { workspaceId, userId });

    // Never leave the user without a workspace.
    const remaining = await prisma.membership.count({ where: { userId } });
    if (remaining === 0) {
      await prisma.workspace.create({
        data: {
          name: "My Workspace",
          memberships: { create: { userId, role: Role.OWNER } },
          subscription: { create: {} },
        },
      });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  logger.error("workspace_route_error", error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
