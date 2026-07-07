import { getWorkspaceContext } from "@/lib/workspace-context";
import { PrivacyPanel } from "@/components/privacy-panel";
import { Role } from "@/generated/prisma/enums";

export const metadata = { title: "Privacy & data" };

const PRIVACY_POINTS = [
  {
    title: "Encrypted at rest",
    text: "Pasted and extracted text is encrypted with AES-256-GCM before it touches the database.",
  },
  {
    title: "Raw files are never stored",
    text: "Uploaded .txt/.docx/.pdf/.csv files are parsed in memory — only the extracted text is kept.",
  },
  {
    title: "Never used for training",
    text: "Your content is sent to the AI provider solely to generate your document and is not used to train models.",
  },
  {
    title: "No content in logs",
    text: "Application logs and audit trails record identifiers and actions only — never document text.",
  },
];

export default async function PrivacyPage() {
  const ctx = await getWorkspaceContext();
  const canManage =
    ctx.membership.role === Role.OWNER || ctx.membership.role === Role.ADMIN;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-700">
          How your data is handled
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {PRIVACY_POINTS.map((point) => (
            <li key={point.title} className="rounded-lg bg-slate-50 p-3">
              <p className="text-sm font-medium text-slate-800">{point.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{point.text}</p>
            </li>
          ))}
        </ul>
      </div>

      <PrivacyPanel
        workspaceId={ctx.workspace.id}
        workspaceName={ctx.workspace.name}
        dataRetentionDays={ctx.workspace.dataRetentionDays}
        isOwner={ctx.membership.role === Role.OWNER}
        canManage={canManage}
      />
    </div>
  );
}
