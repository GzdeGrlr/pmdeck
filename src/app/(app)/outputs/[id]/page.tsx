import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";
import { OutputEditor } from "@/components/output-editor";

export const metadata = { title: "Output editor" };

export default async function OutputPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const ctx = await getWorkspaceContext();

  const output = await prisma.generatedOutput.findFirst({
    // Tenancy enforced in the query itself: id AND workspace membership.
    where: { id, workspaceId: ctx.workspace.id },
    include: { project: { select: { id: true, name: true } } },
  });
  if (!output) notFound();

  const projects = await prisma.project.findMany({
    where: { workspaceId: ctx.workspace.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true },
  });

  return (
    <OutputEditor
      output={{
        id: output.id,
        workspaceId: output.workspaceId,
        title: output.title,
        content: output.content,
        type: output.type,
        tone: output.tone,
        model: output.model,
        projectId: output.projectId,
        documentId: output.documentId,
        createdAt: output.createdAt.toISOString(),
      }}
      projects={projects}
      quotaExhausted={ctx.siteExhausted || ctx.generationsUsed >= ctx.limits.generationsPerMonth}
      exportFormats={ctx.limits.exportFormats}
    />
  );
}
