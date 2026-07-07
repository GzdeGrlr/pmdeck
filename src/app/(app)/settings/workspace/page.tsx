import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";
import { WorkspacePanel } from "@/components/workspace-panel";
import { withinMemberLimit } from "@/lib/plans";
import { Role } from "@/generated/prisma/enums";

export const metadata = { title: "Workspace settings" };

const ACTION_LABELS: Record<string, string> = {
  LOGIN: "Login",
  FILE_UPLOAD: "File upload",
  GENERATION: "Generation",
  EXPORT: "Export",
  SUBSCRIPTION_CHANGE: "Subscription change",
  WORKSPACE_DELETE: "Workspace delete",
  DATA_DELETE: "Data delete",
  MEMBER_INVITE: "Member invited",
  MEMBER_REMOVE: "Member removed",
  SETTINGS_CHANGE: "Settings change",
};

function metadataSummary(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object") return "—";
  return Object.entries(metadata as Record<string, unknown>)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(", ")
    .slice(0, 120);
}

export default async function WorkspaceSettingsPage() {
  const ctx = await getWorkspaceContext();

  const members = await prisma.membership.findMany({
    where: { workspaceId: ctx.workspace.id },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true, image: true } },
    },
  });

  const canManage =
    ctx.membership.role === Role.OWNER || ctx.membership.role === Role.ADMIN;
  const canInvite = withinMemberLimit(ctx.plan, members.length);

  const auditLogs = ctx.limits.auditLogView
    ? await prisma.auditLog.findMany({
        where: { workspaceId: ctx.workspace.id },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { user: { select: { email: true, name: true } } },
      })
    : [];

  return (
    <div className="space-y-5">
      <WorkspacePanel
        workspaceId={ctx.workspace.id}
        workspaceName={ctx.workspace.name}
        members={members.map((m) => ({
          id: m.id,
          role: m.role,
          user: { id: m.user.id, name: m.user.name, email: m.user.email },
        }))}
        currentUserId={ctx.userId}
        canManage={canManage}
        canInvite={canInvite}
        maxMembers={ctx.limits.maxMembers}
        planLabel={ctx.limits.label}
      />

      {/* Audit log (Team plan) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">Audit log</h2>
        {!ctx.limits.auditLogView ? (
          <p className="text-sm text-slate-500">
            The audit log (logins, uploads, generations, exports, member and
            billing changes) is available on the Team plan.{" "}
            <Link href="/settings/billing" className="text-indigo-600 hover:underline">
              Upgrade
            </Link>
          </p>
        ) : auditLogs.length === 0 ? (
          <p className="text-sm text-slate-500">No activity recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-4 font-medium">When</th>
                  <th className="py-2 pr-4 font-medium">Action</th>
                  <th className="py-2 pr-4 font-medium">Actor</th>
                  <th className="py-2 pr-4 font-medium">Details</th>
                  <th className="py-2 font-medium">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="align-top">
                    <td className="whitespace-nowrap py-2 pr-4 text-xs text-slate-500">
                      {log.createdAt.toLocaleString()}
                    </td>
                    <td className="py-2 pr-4">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {ACTION_LABELS[log.action] ?? log.action}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-xs text-slate-600">
                      {log.user?.email ?? "system"}
                    </td>
                    <td className="max-w-[280px] truncate py-2 pr-4 text-xs text-slate-500">
                      {metadataSummary(log.metadata)}
                    </td>
                    <td className="whitespace-nowrap py-2 text-xs text-slate-400">
                      {log.ip ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
