import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";
import { ProjectActions } from "@/components/project-actions";

export const metadata = { title: "Project" };

const TYPE_LABELS: Record<string, string> = {
  PRD: "PRD",
  USER_STORIES: "User stories",
  ACCEPTANCE_CRITERIA: "Acceptance criteria",
  JIRA_TICKETS: "Jira tickets",
  SPRINT_PLAN: "Sprint plan",
  RELEASE_NOTES: "Release notes",
  FIGMA_PROMPT: "Figma prompt",
  QA_TEST_CASES: "QA test cases",
  STAKEHOLDER_SUMMARY: "Stakeholder summary",
};

export default async function ProjectPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const ctx = await getWorkspaceContext();

  const project = await prisma.project.findFirst({
    // Tenancy enforced in the query itself: id AND workspace membership.
    where: { id, workspaceId: ctx.workspace.id },
    include: {
      outputs: {
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, type: true, createdAt: true },
      },
      documents: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          source: true,
          filename: true,
          sizeBytes: true,
          createdAt: true,
        },
      },
    },
  });
  if (!project) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-slate-400">
            <Link href="/projects" className="hover:text-slate-600">
              Projects
            </Link>{" "}
            / {project.name}
          </p>
          <h1 className="mt-1 truncate text-2xl font-bold text-slate-900">
            {project.name}
          </h1>
          {project.description && (
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              {project.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/generate?projectId=${project.id}`}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            New generation
          </Link>
          <ProjectActions
            project={{
              id: project.id,
              name: project.name,
              description: project.description,
            }}
          />
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Generated outputs
        </h2>
        {project.outputs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Nothing generated in this project yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {project.outputs.map((output) => (
              <Link
                key={output.id}
                href={`/outputs/${output.id}`}
                className="flex items-center justify-between gap-4 px-5 py-3 transition hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {output.title}
                  </p>
                  <p className="text-xs text-slate-400">
                    {TYPE_LABELS[output.type] ?? output.type} ·{" "}
                    {output.createdAt.toLocaleString()}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                  {TYPE_LABELS[output.type] ?? output.type}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Source documents
        </h2>
        {project.documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No pasted or uploaded sources in this project yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {project.documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-4 px-5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {doc.filename ?? "Pasted text"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {doc.source === "UPLOAD" ? "Upload" : "Paste"} ·{" "}
                    {(doc.sizeBytes / 1024).toFixed(1)} KB ·{" "}
                    {doc.createdAt.toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
