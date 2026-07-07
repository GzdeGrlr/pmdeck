import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction } from "@/generated/prisma/enums";

export const runtime = "nodejs";

async function loadOutputForUser(userId: string, outputId: string) {
  const output = await prisma.generatedOutput.findUnique({
    where: { id: outputId },
  });
  if (!output) throw new HttpError(404, "Output not found.");
  // Tenancy check — throws 404 for non-members so ids can't be probed.
  const ctx = await requireWorkspaceMember(userId, output.workspaceId);
  return { output, ...ctx };
}

export async function GET(
  _req: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await requireUser();
    const { id } = await props.params;
    const { output } = await loadOutputForUser(userId, id);
    return Response.json({ output });
  } catch (error) {
    return errorResponse(error);
  }
}

const patchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  content: z.string().min(1).max(500_000).optional(),
  projectId: z.string().min(1).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await requireUser();
    const { id } = await props.params;
    const { output } = await loadOutputForUser(userId, id);

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { title, content, projectId } = parsed.data;

    if (projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, workspaceId: output.workspaceId },
      });
      if (!project) throw new HttpError(404, "Project not found.");
    }

    const updated = await prisma.generatedOutput.update({
      where: { id: output.id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(content !== undefined ? { content } : {}),
        ...(projectId !== undefined ? { projectId } : {}),
      },
    });
    return Response.json({ output: updated });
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
    const { output } = await loadOutputForUser(userId, id);

    await prisma.generatedOutput.delete({ where: { id: output.id } });
    await audit({
      workspaceId: output.workspaceId,
      userId,
      action: AuditAction.DATA_DELETE,
      metadata: { outputId: output.id, kind: "output" },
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
  logger.error("outputs_route_error", error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
