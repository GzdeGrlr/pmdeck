import { NextRequest } from "next/server";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { canUploadFiles } from "@/lib/plans";
import { extractText, extensionOf, MAX_UPLOAD_BYTES } from "@/lib/files/parse";
import { DEMO, sourceLimitMessage } from "@/lib/demo";
import { sanitizeUserContent } from "@/lib/sanitize";
import { encryptText, sha256 } from "@/lib/crypto";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction, DocumentSource } from "@/generated/prisma/enums";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireUser();

    const form = await req.formData().catch(() => null);
    if (!form) throw new HttpError(400, "Expected multipart form data.");

    const workspaceId = form.get("workspaceId");
    const projectId = form.get("projectId");
    const file = form.get("file");
    if (typeof workspaceId !== "string" || !workspaceId) {
      throw new HttpError(400, "workspaceId is required.");
    }
    if (!(file instanceof File)) {
      throw new HttpError(400, "No file provided.");
    }

    const { plan } = await requireWorkspaceMember(userId, workspaceId);
    if (!canUploadFiles(plan)) {
      throw new HttpError(403, "File uploads are available on the Pro plan. Upgrade to unlock them.");
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new HttpError(413, "File is too large (max 10 MB).");
    }
    if (!extensionOf(file.name)) {
      throw new HttpError(400, "Unsupported file type. Allowed: .txt, .docx, .pdf, .csv");
    }

    if (typeof projectId === "string" && projectId) {
      const project = await prisma.project.findFirst({
        where: { id: projectId, workspaceId },
      });
      if (!project) throw new HttpError(404, "Project not found.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const rawText = await extractText(file.name, buffer);
    const { text } = sanitizeUserContent(rawText);
    if (text.length > DEMO.sourceChars) throw new HttpError(400, sourceLimitMessage);
    if (!text.trim()) {
      throw new HttpError(400, "No readable text could be extracted from this file.");
    }

    const document = await prisma.document.create({
      data: {
        workspaceId,
        projectId: typeof projectId === "string" && projectId ? projectId : null,
        source: DocumentSource.UPLOAD,
        filename: file.name.slice(0, 255),
        contentEncrypted: encryptText(text),
        contentHash: sha256(text),
        sizeBytes: Buffer.byteLength(text, "utf8"),
      },
    });

    await audit({
      workspaceId,
      userId,
      action: AuditAction.FILE_UPLOAD,
      metadata: {
        documentId: document.id,
        filename: document.filename,
        sizeBytes: file.size,
        extractedChars: text.length,
      },
      ip: clientIp(req.headers),
    });

    return Response.json({
      document: {
        id: document.id,
        filename: document.filename,
        chars: text.length,
      },
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    logger.error("upload_route_error", error);
    return Response.json(
      { error: "Upload failed. Please try again." },
      { status: 500 },
    );
  }
}
