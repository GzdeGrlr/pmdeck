import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser, requireWorkspaceMember } from "@/lib/authz";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";

export const metadata = { title: "Dashboard" };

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

async function switchWorkspace(form: FormData) {
  "use server";
  const { userId } = await requireUser();
  const id = form.get("workspace");
  if (typeof id !== "string" || !id) return;
  await requireWorkspaceMember(userId, id);
  (await cookies()).set("pmdeck-workspace", id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  redirect("/dashboard");
}

export default async function DashboardPage() {
  const ctx = await getWorkspaceContext();

  const [recentOutputs, projectCount, outputCount] = await Promise.all([
    prisma.generatedOutput.findMany({
      where: { workspaceId: ctx.workspace.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        title: true,
        type: true,
        createdAt: true,
        project: { select: { name: true } },
      },
    }),
    prisma.project.count({ where: { workspaceId: ctx.workspace.id } }),
    prisma.generatedOutput.count({ where: { workspaceId: ctx.workspace.id } }),
  ]);

  const limit = ctx.limits.generationsPerMonth;
  const used = ctx.generationsUsed;
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const firstName = ctx.userName?.trim().split(/\s+/)[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          </h1>
          <p className="text-sm text-slate-500">
            {ctx.workspace.name} ·{" "}
            <span className="font-medium text-indigo-600">
              {ctx.limits.label} plan
            </span>
          </p>
        </div>
        <Link
          href="/generate"
          className="primary-action px-5 py-2.5 text-sm"
        >
          + New document
        </Link>
      </div>

      {ctx.workspaces.length > 1 && (
        <form action={switchWorkspace} className="flex items-center gap-2 text-sm">
          <select
            aria-label="Workspace"
            className="min-w-0 max-w-xs rounded-lg border border-slate-200 bg-white px-3 py-2"
            name="workspace"
            defaultValue={ctx.workspace.id}
            key={ctx.workspace.id}
          >
            {ctx.workspaces.map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          <button type="submit" className="rounded-lg border border-indigo-200 bg-white px-3 py-2 font-medium text-indigo-700 hover:bg-indigo-50">
            Switch workspace
          </button>
        </form>
      )}

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Your AI requests this month</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {used}
            <span className="text-base font-normal text-slate-500">
              {" "}
              / {limit}
            </span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${
                pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-indigo-500"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          {(pct >= 100 || ctx.siteExhausted) && (
            <p className="mt-2 text-xs text-slate-500">
              {ctx.siteExhausted ? "Site limit reached." : "Monthly limit reached."}{" "}
              <Link href="/#example" className="text-indigo-600 hover:underline">
                Try the examples
              </Link>
            </p>
          )}
        </div>
        <Link
          href="/projects"
          className="rounded-xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300"
        >
          <p className="text-sm text-slate-500">Projects</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{projectCount}</p>
          <p className="mt-3 text-xs text-indigo-600">View projects →</p>
        </Link>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Documents generated</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{outputCount}</p>
          <p className="mt-3 text-xs text-slate-500">All time in this workspace</p>
        </div>
      </div>

      {/* Recent outputs */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Recent outputs
        </h2>
        {recentOutputs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-lg font-semibold text-slate-700">
              Nothing generated yet
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
              Paste a meeting transcript or raw notes and PMDeck will turn
              them into a PRD, user stories, Jira tickets, and more.
            </p>
            <Link
              href="/generate"
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Generate your first document
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {recentOutputs.map((output) => (
              <Link
                key={output.id}
                href={`/outputs/${output.id}`}
                className="flex items-center justify-between gap-4 px-5 py-3 transition hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">
                    {output.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {TYPE_LABELS[output.type] ?? output.type}
                    {output.project ? ` · ${output.project.name}` : ""} ·{" "}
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
    </div>
  );
}
