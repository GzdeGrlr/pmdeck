import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";
import { withinProjectLimit } from "@/lib/plans";
import { NewProjectForm } from "@/components/new-project-form";

export const metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const ctx = await getWorkspaceContext();
  const projects = await prisma.project.findMany({
    where: { workspaceId: ctx.workspace.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { outputs: true, documents: true } } },
  });

  const atLimit = !withinProjectLimit(ctx.plan, projects.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="text-sm text-slate-500">
            Group generated documents by product area or initiative.
          </p>
        </div>
        <NewProjectForm
          workspaceId={ctx.workspace.id}
          atLimit={atLimit}
          planLabel={ctx.limits.label}
        />
      </div>

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-lg font-semibold text-slate-700">No projects yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Create your first project to keep PRDs, user stories, and tickets
            organized — or jump straight to a{" "}
            <Link href="/generate" className="text-indigo-600 hover:underline">
              new generation
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="group rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
            >
              <h2 className="truncate font-semibold text-slate-900 group-hover:text-indigo-700">
                {project.name}
              </h2>
              {project.description && (
                <p className="mt-1 line-clamp-2 text-sm text-slate-500">
                  {project.description}
                </p>
              )}
              <p className="mt-3 text-xs text-slate-400">
                {project._count.outputs} output
                {project._count.outputs === 1 ? "" : "s"} ·{" "}
                {project._count.documents} source
                {project._count.documents === 1 ? "" : "s"} · updated{" "}
                {project.updatedAt.toLocaleDateString()}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
