import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction } from "@/generated/prisma/enums";

export const runtime = "nodejs";

async function loadProjectForUser(userId: string, projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new HttpError(404, "Project not found.");
  // Tenancy check — throws 404 for non-members so ids can't be probed.
  const ctx = await requireWorkspaceMember(userId, project.workspaceId);
  return { project, ...ctx };
}

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(2_000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await requireUser();
    const { id } = await props.params;
    const { project } = await loadProjectForUser(userId, id);

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { name, description } = parsed.data;

    const updated = await prisma.project.update({
      where: { id: project.id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
      },
    });
    return Response.json({ project: updated });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  req: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await requireUser();
    const { id } = await props.params;
    const { project } = await loadProjectForUser(userId, id);

    // Outputs/documents keep existing (projectId → null via SetNull).
    await prisma.project.delete({ where: { id: project.id } });
    await audit({
      workspaceId: project.workspaceId,
      userId,
      action: AuditAction.DATA_DELETE,
      metadata: { projectId: project.id, kind: "project" },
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
  logger.error("project_route_error", error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
