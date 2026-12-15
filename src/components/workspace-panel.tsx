"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Member {
  id: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  user: { id: string; name: string | null; email: string | null };
}

interface Props {
  workspaceId: string;
  workspaceName: string;
  members: Member[];
  currentUserId: string;
  canManage: boolean;
  canInvite: boolean;
  maxMembers: number;
  planLabel: string;
}

export function WorkspacePanel({
  workspaceId,
  workspaceName,
  members,
  currentUserId,
  canManage,
  canInvite,
  maxMembers,
  planLabel,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(workspaceName);
  const [savingName, setSavingName] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"MEMBER" | "ADMIN">("MEMBER");
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function flash(kind: "ok" | "err", text: string) {
    setMessage({ kind, text });
    setTimeout(() => setMessage(null), 5000);
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || name.trim() === workspaceName) return;
    setSavingName(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed.");
      flash("ok", "Workspace renamed.");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSavingName(false);
    }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      const res = await fetch("/api/workspace/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Invite failed.");
      setInviteEmail("");
      flash("ok", "Member added.");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Invite failed.");
    } finally {
      setInviting(false);
    }
  }

  async function removeMember(memberUserId: string) {
    if (!confirm("Remove this member from the workspace?")) return;
    try {
      const res = await fetch("/api/workspace/members", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, memberUserId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Remove failed.");
      flash("ok", "Member removed.");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Remove failed.");
    }
  }

  return (
    <div className="space-y-5">
      {message && (
        <div
          className={`rounded-lg px-4 py-2 text-sm ${
            message.kind === "ok"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Rename */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">
          Workspace name
        </h2>
        <form onSubmit={saveName} className="flex max-w-md gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            disabled={!canManage}
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
            aria-label="Workspace name"
          />
          {canManage && (
            <button
              type="submit"
              disabled={savingName || !name.trim() || name.trim() === workspaceName}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
            >
              {savingName ? "Saving…" : "Save"}
            </button>
          )}
        </form>
      </div>

      {/* Members */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">Members</h2>
          <span className="text-xs text-slate-400">
            {members.length} / {Number.isFinite(maxMembers) ? maxMembers : "∞"} seats
          </span>
        </div>
        <ul className="divide-y divide-slate-100">
          {members.map((member) => (
            <li key={member.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">
                  {member.user.name ?? member.user.email}
                  {member.user.id === currentUserId && (
                    <span className="ml-1 text-xs text-slate-400">(you)</span>
                  )}
                </p>
                <p className="truncate text-xs text-slate-400">{member.user.email}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
                  {member.role.toLowerCase()}
                </span>
                {canManage &&
                  member.role !== "OWNER" &&
                  member.user.id !== currentUserId && (
                    <button
                      onClick={() => void removeMember(member.user.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
              </div>
            </li>
          ))}
        </ul>

        {canManage && canInvite && (
          <form onSubmit={invite} className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="min-w-0 flex-1 basis-48 rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              aria-label="Invite email"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "MEMBER" | "ADMIN")}
              className="rounded-md border border-slate-300 px-2 py-2 text-sm"
              aria-label="Invite role"
            >
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </select>
            <button
              type="submit"
              disabled={inviting || !inviteEmail.trim()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
            >
              {inviting ? "Adding…" : "Invite"}
            </button>
            <p className="w-full text-xs text-slate-400">
              The invitee must already have signed in to PMDeck with Google.
            </p>
          </form>
        )}
        {canManage && !canInvite && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
            Shared workspaces are available on the Team plan (current: {planLabel}).{" "}
            <a href="/settings/billing" className="text-indigo-600 hover:underline">
              Upgrade
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
