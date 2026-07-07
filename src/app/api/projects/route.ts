import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { limitsFor, withinProjectLimit } from "@/lib/plans";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const workspaceId = req.nextUrl.searchParams.get("workspaceId");
    if (!workspaceId) throw new HttpError(400, "workspaceId is required.");
    await requireWorkspaceMember(userId, workspaceId);

    const projects = await prisma.project.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: "desc" },
      include: { _count: { select: { outputs: true, documents: true } } },
    });
    return Response.json({ projects });
  } catch (error) {
    return errorResponse(error);
  }
}

const createSchema = z.object({
  workspaceId: z.string().min(1),
  name: z.string().min(1).max(120),
  description: z.string().max(2_000).nullish(),
});

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId, name, description } = parsed.data;

    const { plan } = await requireWorkspaceMember(userId, workspaceId);

    // Plan gate: project count
    const count = await prisma.project.count({ where: { workspaceId } });
    if (!withinProjectLimit(plan, count)) {
      throw new HttpError(
        403,
        `The ${limitsFor(plan).label} plan allows up to ${limitsFor(plan).maxProjects} projects. Upgrade to add more.`,
      );
    }

    const project = await prisma.project.create({
      data: { workspaceId, name, description: description ?? null },
    });
    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  logger.error("projects_route_error", error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}
