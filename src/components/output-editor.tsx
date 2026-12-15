"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { OutputType, Tone } from "@/generated/prisma/enums";
import { MarkdownPreview } from "@/components/markdown-preview";
import { readSseStream } from "@/lib/sse-client";
import type { ExportFormat } from "@/lib/plans";

const TONE_LABELS: Record<Tone, string> = {
  CONCISE: "Concise",
  DETAILED: "Detailed",
  TECHNICAL: "Technical",
  EXECUTIVE: "Executive-friendly",
};

const CSV_TYPES: OutputType[] = [
  "JIRA_TICKETS" as OutputType,
  "QA_TEST_CASES" as OutputType,
  "USER_STORIES" as OutputType,
];

interface OutputData {
  id: string;
  workspaceId: string;
  title: string;
  content: string;
  type: OutputType;
  tone: Tone;
  model: string;
  projectId: string | null;
  documentId: string | null;
  createdAt: string;
}

interface Props {
  output: OutputData;
  projects: { id: string; name: string }[];
  exportFormats: ExportFormat[];
  quotaExhausted: boolean;
}

export function OutputEditor({ output, projects, exportFormats, quotaExhausted }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(output.title);
  const [content, setContent] = useState(output.content);
  const [projectId, setProjectId] = useState(output.projectId ?? "");
  const [mode, setMode] = useState<"preview" | "edit">("preview");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [regenTone, setRegenTone] = useState<Tone>(output.tone);
  const [regenerating, setRegenerating] = useState(false);
  const [regenPreview, setRegenPreview] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function flash(kind: "ok" | "err", text: string) {
    setMessage({ kind, text });
    setTimeout(() => setMessage(null), 4000);
  }

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/outputs/${output.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, projectId: projectId || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed.");
      setDirty(false);
      flash("ok", "Saved.");
      router.refresh();
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function copyToClipboard(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      flash("ok", `${label} copied to clipboard.`);
    } catch {
      flash("err", "Couldn't access the clipboard.");
    }
  }

  function copyJiraTickets() {
    // Tickets are separated by horizontal rules in the template.
    void copyToClipboard(content, "Jira-ready tickets");
  }

  async function regenerate() {
    if (!output.documentId) return;
    setRegenerating(true);
    setRegenPreview("");
    setMessage(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: output.workspaceId,
          projectId: projectId || null,
          documentId: output.documentId,
          type: output.type,
          tone: regenTone,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Regeneration failed.");
      }
      let newId: string | null = null;
      for await (const event of readSseStream(res)) {
        if (typeof event.delta === "string") setRegenPreview((p) => p + event.delta);
        else if (typeof event.error === "string") throw new Error(event.error);
        else if (event.done && typeof event.outputId === "string") newId = event.outputId;
      }
      if (newId) {
        router.push(`/outputs/${newId}`);
        return;
      }
      throw new Error("Regeneration ended unexpectedly.");
    } catch (e) {
      flash("err", e instanceof Error ? e.message : "Regeneration failed.");
      setRegenerating(false);
      router.refresh();
    }
  }

  async function remove() {
    if (!confirm("Delete this output? This cannot be undone.")) return;
    const res = await fetch(`/api/outputs/${output.id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/dashboard");
      router.refresh();
    } else {
      flash("err", "Delete failed.");
    }
  }

  const canCsv = exportFormats.includes("csv") && CSV_TYPES.includes(output.type);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 basis-full sm:flex-1">
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            className="w-full rounded-md border border-transparent bg-transparent text-xl font-bold text-slate-900 focus:border-slate-300 focus:bg-white focus:outline-none"
            aria-label="Output title"
          />
          <p className="mt-1 text-xs text-slate-400">
            {output.type.replaceAll("_", " ")} · {TONE_LABELS[output.tone]} tone ·{" "}
            {output.model} · <time dateTime={output.createdAt} suppressHydrationWarning>{new Date(output.createdAt).toLocaleString()}</time>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void save()}
            disabled={saving || !dirty}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          <button
            onClick={() => void remove()}
            className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 transition hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>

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

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="mr-2 flex overflow-hidden rounded-lg border border-slate-300">
          {(["preview", "edit"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 text-sm capitalize ${
                mode === m ? "bg-slate-800 text-white" : "bg-white text-slate-600"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <button
          onClick={() => void copyToClipboard(content, "Markdown")}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
        >
          Copy markdown
        </button>
        {output.type === "JIRA_TICKETS" && (
          <button
            onClick={copyJiraTickets}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
          >
            Copy Jira tickets
          </button>
        )}

        {(["md", "pdf", "csv"] as const).map((format) => {
          const allowed =
            format === "csv" ? canCsv : exportFormats.includes(format);
          if (!allowed && !exportFormats.length) return null; // Free: hide all
          if (format === "csv" && !CSV_TYPES.includes(output.type)) return null;
          return (
            <a
              key={format}
              href={allowed ? `/api/outputs/${output.id}/export?format=${format}` : "/pricing"}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                allowed
                  ? "border-slate-300 text-slate-700 hover:bg-slate-50"
                  : "border-slate-200 text-slate-400"
              }`}
              title={allowed ? undefined : "Available on the Pro plan"}
            >
              Export .{format}
            </a>
          );
        })}
        {!exportFormats.length && (
          <Link href="/pricing" className="text-xs text-indigo-600 hover:underline">
            Upgrade to export .md / .pdf / .csv
          </Link>
        )}

        <div className="flex max-w-full flex-wrap items-center gap-2 sm:ml-auto">
          <select
            value={regenTone}
            onChange={(e) => setRegenTone(e.target.value as Tone)}
            disabled={regenerating}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
            aria-label="Regeneration tone"
          >
            {(Object.keys(TONE_LABELS) as Tone[]).map((t) => (
              <option key={t} value={t}>
                {TONE_LABELS[t]}
              </option>
            ))}
          </select>
          <button
            onClick={() => void regenerate()}
            disabled={regenerating || !output.documentId || quotaExhausted}
            title={
              quotaExhausted ? "Monthly AI limit reached" : output.documentId
                ? "Use one AI request to generate a fresh version"
                : "Original source is no longer available"
            }
            className="rounded-md border border-indigo-300 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50 disabled:opacity-40"
          >
            {regenerating ? "Regenerating…" : "Regenerate"}
          </button>
        </div>
      </div>

      {output.documentId && (
        <p className="text-xs text-slate-600">
          {quotaExhausted ? "Monthly AI limit reached. You can still edit and copy this document." : "Regenerating uses one AI request."}
        </p>
      )}
      {/* Project assignment */}
      <div className="flex items-center gap-2 text-sm">
        <label className="text-slate-500">Project:</label>
        <select
          value={projectId}
          onChange={(e) => {
            setProjectId(e.target.value);
            setDirty(true);
          }}
          className="min-w-0 rounded-md border border-slate-300 px-2 py-1 text-sm"
        >
          <option value="">No project</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Regeneration live preview */}
      {regenerating && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
          <p className="mb-2 text-sm font-medium text-indigo-700">
            Regenerating with {TONE_LABELS[regenTone]} tone…
          </p>
          {regenPreview ? (
            <MarkdownPreview markdown={regenPreview} />
          ) : (
            <div className="h-4 w-1/2 animate-pulse rounded bg-indigo-100" />
          )}
        </div>
      )}

      {/* Body */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        {mode === "edit" ? (
          <textarea
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setDirty(true);
            }}
            rows={28}
            className="w-full resize-y rounded-lg border border-slate-200 p-4 font-mono text-sm leading-relaxed focus:border-indigo-500 focus:outline-none"
          />
        ) : (
          <MarkdownPreview markdown={content} />
        )}
      </div>
    </div>
  );
}
