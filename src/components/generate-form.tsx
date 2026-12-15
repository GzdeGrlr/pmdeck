"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { OutputType, Tone } from "@/generated/prisma/enums";
import { MarkdownPreview } from "@/components/markdown-preview";
import { PrivacyDisclaimer } from "@/components/privacy-disclaimer";
import { DEMO, sourceLimitMessage } from "@/lib/demo";
import { readSseStream } from "@/lib/sse-client";

const TYPE_LABELS: Record<OutputType, string> = {
  PRD: "PRD",
  USER_STORIES: "User stories",
  ACCEPTANCE_CRITERIA: "Acceptance criteria",
  JIRA_TICKETS: "Jira tickets",
  SPRINT_PLAN: "Sprint plan",
  RELEASE_NOTES: "Release notes",
  FIGMA_PROMPT: "Figma design prompt",
  QA_TEST_CASES: "QA test cases",
  STAKEHOLDER_SUMMARY: "Stakeholder summary",
};

const ALL_TYPES = Object.keys(TYPE_LABELS) as OutputType[];

const TONE_LABELS: Record<Tone, string> = {
  CONCISE: "Concise",
  DETAILED: "Detailed",
  TECHNICAL: "Technical",
  EXECUTIVE: "Executive-friendly",
};

interface Props {
  workspaceId: string;
  siteExhausted: boolean;
  allowedTypes: OutputType[];
  canUpload: boolean;
  generationsUsed: number;
  generationsLimit: number;
  projects: { id: string; name: string }[];
  defaultProjectId?: string | null;
}

export function GenerateForm({
  workspaceId,
  siteExhausted,
  allowedTypes,
  canUpload,
  generationsUsed,
  generationsLimit,
  projects,
  defaultProjectId,
}: Props) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [text, setText] = useState("");
  const [uploadedDoc, setUploadedDoc] = useState<{
    id: string;
    filename: string;
    chars: number;
  } | null>(null);
  const [type, setType] = useState<OutputType>("PRD" as OutputType);
  const [tone, setTone] = useState<Tone>("DETAILED" as Tone);
  const [projectId, setProjectId] = useState(
    defaultProjectId && projects.some((p) => p.id === defaultProjectId)
      ? defaultProjectId
      : "",
  );
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const remaining = Math.max(0, generationsLimit - generationsUsed);
  const quotaExhausted = siteExhausted || remaining <= 0;
  const tooLong = text.trim().length > DEMO.sourceChars;
  const hasInput = uploadedDoc !== null || text.trim().length > 0;

  async function handleUpload(file: File) {
    setError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("workspaceId", workspaceId);
      if (projectId) form.append("projectId", projectId);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed.");
      setUploadedDoc({
        id: data.document.id,
        filename: data.document.filename,
        chars: data.document.chars,
      });
      setText("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleGenerate() {
    setError(null);
    setNotice(null);
    setPreview("");
    setGenerating(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId,
          projectId: projectId || null,
          documentId: uploadedDoc?.id ?? null,
          text: uploadedDoc ? null : text,
          type,
          tone,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Generation failed.");
      }
      let outputId: string | null = null;
      for await (const event of readSseStream(res)) {
        if (typeof event.delta === "string") {
          setPreview((p) => p + event.delta);
        } else if (typeof event.notice === "string") {
          setNotice(event.notice);
        } else if (typeof event.error === "string") {
          throw new Error(event.error);
        } else if (event.done && typeof event.outputId === "string") {
          outputId = event.outputId;
        }
      }
      if (outputId) {
        router.push(`/outputs/${outputId}`);
        return;
      }
      throw new Error("Generation ended unexpectedly. Please try again.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed.");
      setGenerating(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-5">
      <PrivacyDisclaimer />
      <p className="text-sm leading-relaxed text-slate-600">
        The demo allows {generationsLimit} AI requests per account each month, including regenerations.
        Requests count once reserved, even if the AI fails. The site also has a shared monthly limit.
      </p>

      {/* Source input */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <label htmlFor="source" className="mb-2 block text-sm font-medium text-slate-700">
          Source material
        </label>
        {uploadedDoc ? (
          <div className="flex items-center justify-between rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm">
            <span className="min-w-0 break-all text-indigo-900">
              📄 {uploadedDoc.filename}{" "}
              <span className="text-indigo-500">
                ({uploadedDoc.chars.toLocaleString()} characters extracted)
              </span>
            </span>
            <button
              type="button"
              onClick={() => setUploadedDoc(null)}
              className="text-indigo-600 hover:underline"
            >
              Remove
            </button>
          </div>
        ) : (
          <textarea id="source"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder="Paste your meeting transcript, user feedback, or raw notes here…"
            className="w-full resize-y rounded-lg border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none"
            disabled={generating}
          />
        )}

        {!uploadedDoc && (
          <p className={`mt-1 text-xs ${tooLong ? "text-red-700" : "text-slate-500"}`}>
            {tooLong ? sourceLimitMessage : `${text.trim().length.toLocaleString("en-US")} / ${DEMO.sourceChars.toLocaleString("en-US")} characters`}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {canUpload ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.docx,.pdf,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleUpload(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || generating}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {uploading ? "Uploading…" : "Upload file (.txt, .docx, .pdf, .csv)"}
              </button>
              <span className="text-xs text-slate-400">Max 10 MB · 12,000 characters</span>
            </>
          ) : (
            <p className="text-xs text-slate-400">
              File uploads are available on the Pro plan.{" "}
              <Link href="/pricing" className="text-indigo-600 hover:underline">
                Upgrade
              </Link>
            </p>
          )}
        </div>
      </div>

      {/* Options */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
        <div>
          <label htmlFor="type" className="mb-1.5 block text-sm font-medium text-slate-700">
            Output type
          </label>
          <select id="type"
            value={type}
            onChange={(e) => setType(e.target.value as OutputType)}
            disabled={generating}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {ALL_TYPES.map((t) => {
              const locked = !allowedTypes.includes(t);
              return (
                <option key={t} value={t} disabled={locked}>
                  {TYPE_LABELS[t]}
                  {locked ? " (Pro)" : ""}
                </option>
              );
            })}
          </select>
        </div>
        <div>
          <label htmlFor="tone" className="mb-1.5 block text-sm font-medium text-slate-700">
            Tone
          </label>
          <select id="tone"
            value={tone}
            onChange={(e) => setTone(e.target.value as Tone)}
            disabled={generating}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {(Object.keys(TONE_LABELS) as Tone[]).map((t) => (
              <option key={t} value={t}>
                {TONE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="project" className="mb-1.5 block text-sm font-medium text-slate-700">
            Project <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <select id="project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            disabled={generating}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">No project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Errors / notices */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-700">
          {notice}
        </div>
      )}

      {/* Action row */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {siteExhausted ? "The site’s monthly AI limit has been reached." : `${remaining} of ${generationsLimit} AI requests left this month`}
        </p>
        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={generating || uploading || !hasInput || tooLong || quotaExhausted}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {generating ? "Generating…" : "Generate"}
        </button>
      </div>
      {quotaExhausted && (
        <p className="text-right text-xs text-red-500">
          AI requests reset on the first of the month (UTC).{" "}
          <Link href="/#example" className="text-indigo-700 underline">Explore the examples</Link>
        </p>
      )}

      {/* Streaming preview */}
      {(generating || preview) && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-700">Preview</h2>
            {generating && (
              <span className="inline-block h-3 w-3 animate-pulse rounded-full bg-indigo-500" />
            )}
          </div>
          {preview ? (
            <MarkdownPreview markdown={preview} />
          ) : (
            <div className="space-y-2">
              <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
