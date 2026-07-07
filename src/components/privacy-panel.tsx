"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Props {
  workspaceId: string;
  workspaceName: string;
  dataRetentionDays: number | null;
  isOwner: boolean;
  canManage: boolean;
}

const RETENTION_OPTIONS = [
  { value: "", label: "Keep forever (default)" },
  { value: "30", label: "Delete after 30 days" },
  { value: "90", label: "Delete after 90 days" },
  { value: "365", label: "Delete after 1 year" },
];

export function PrivacyPanel({
  workspaceId,
  workspaceName,
  dataRetentionDays,
  isOwner,
  canManage,
}: Props) {
  const router = useRouter();
  const [retention, setRetention] = useState(
    dataRetentionDays === null ? "" : String(dataRetentionDays),
  );
  const [savingRetention, setSavingRetention] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<"data" | "workspace" | null>(null);
  const [confirmName, setConfirmName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function flash(kind: "ok" | "err", text: string) {
    setMessage({ kind, text });
    setTimeout(() => setMessage(null), 5000);
  }

  async function saveRetention(value: string) {
    setRetention(value);
    setSavingRetention(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          dataRetentionDays: value === "" ? null : Number(value),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed.");
      flash(
        "ok",
        value === ""
          ? "Data will be kept until you delete it."
          : `Documents and outputs older than ${value} days will be purged automatically.`,
      );
      router.refresh();
    } catch (e) {
      setRetention(dataRetentionDays === null ? "" : String(dataRetentionDays));
      flash("err", e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSavingRetention(false);
    }
  }

  async function runDelete() {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      const res = await fetch("/api/workspace", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          scope: confirmTarget,
          confirmName: confirmName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Delete failed.");
      if (confirmTarget === "workspace") {
        window.location.href = "/dashboard";
        return;
      }
      setConfirmTarget(null);
      setConfirmName("");
      flash(
        "ok",
        `Deleted ${data.deleted?.documents ?? 0} documents and ${data.deleted?.outputs ?? 0} outputs.`,
      );
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Delete failed.");
    } finally {
      setDeleting(false);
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

      {/* Retention */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 text-sm font-semibold text-slate-700">Data retention</h2>
        <p className="mb-3 text-xs text-slate-500">
          Automatically delete source documents and generated outputs after a
          period. Applied lazily on access and daily by a scheduled job.
        </p>
        <select
          value={retention}
          onChange={(e) => void saveRetention(e.target.value)}
          disabled={!canManage || savingRetention}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
          aria-label="Data retention"
        >
          {RETENTION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {!canManage && (
          <p className="mt-2 text-xs text-slate-400">
            Only workspace owners and admins can change retention.
          </p>
        )}
      </div>

      {/* Danger zone */}
      <div className="rounded-xl border border-red-200 bg-white p-5">
        <h2 className="mb-1 text-sm font-semibold text-red-700">Danger zone</h2>
        <p className="mb-4 text-xs text-slate-500">
          These actions are permanent and cannot be undone.
          {!isOwner && " Only the workspace owner can perform them."}
        </p>

        {confirmTarget ? (
          <div className="space-y-3 rounded-lg border border-red-200 bg-red-50/50 p-4">
            <p className="text-sm text-slate-700">
              {confirmTarget === "data"
                ? "This deletes every source document and generated output in this workspace. Projects, members, and settings are kept."
                : "This deletes the entire workspace: all documents, outputs, projects, members, and its subscription record."}
            </p>
            <p className="text-sm text-slate-700">
              Type <span className="font-semibold">{workspaceName}</span> to confirm:
            </p>
            <input
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={workspaceName}
              className="w-full max-w-sm rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              aria-label="Confirm workspace name"
            />
            <div className="flex gap-2">
              <button
                onClick={() => void runDelete()}
                disabled={deleting || confirmName.trim() !== workspaceName}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-40"
              >
                {deleting
                  ? "Deleting…"
                  : confirmTarget === "data"
                    ? "Delete all data"
                    : "Delete workspace"}
              </button>
              <button
                onClick={() => {
                  setConfirmTarget(null);
                  setConfirmName("");
                }}
                disabled={deleting}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setConfirmTarget("data")}
              disabled={!isOwner}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 transition hover:bg-red-50 disabled:opacity-40"
            >
              Delete all data
            </button>
            <button
              onClick={() => setConfirmTarget("workspace")}
              disabled={!isOwner}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 transition hover:bg-red-50 disabled:opacity-40"
            >
              Delete workspace
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
