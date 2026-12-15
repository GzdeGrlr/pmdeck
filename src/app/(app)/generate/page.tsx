import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";
import { GenerateForm } from "@/components/generate-form";

export const metadata = { title: "New generation" };

export default async function GeneratePage(props: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const { projectId } = await props.searchParams;
  const ctx = await getWorkspaceContext();
  const projects = await prisma.project.findMany({
    where: { workspaceId: ctx.workspace.id },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-bold text-slate-900">New generation</h1>
      <p className="mb-6 text-sm text-slate-500">
        Paste a meeting transcript, feedback, or raw notes — PMDeck turns it
        into a structured product document.
      </p>
      <GenerateForm
        workspaceId={ctx.workspace.id}
        siteExhausted={ctx.siteExhausted}
        allowedTypes={ctx.limits.allowedOutputTypes}
        canUpload={ctx.limits.fileUploads}
        generationsUsed={ctx.generationsUsed}
        generationsLimit={ctx.limits.generationsPerMonth}
        projects={projects}
        defaultProjectId={projectId ?? null}
      />
    </div>
  );
}
