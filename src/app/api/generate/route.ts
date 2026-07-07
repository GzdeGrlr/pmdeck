import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import {
  canUseOutputType,
  limitsFor,
  withinMonthlyGenerationLimit,
} from "@/lib/plans";
import {
  checkGenerationRateLimit,
  generationsUsedThisMonth,
  recordGeneration,
  recordGenerationAttempt,
} from "@/lib/rate-limit";
import { sanitizeUserContent } from "@/lib/sanitize";
import { encryptText, decryptText, sha256 } from "@/lib/crypto";
import { buildPrompt, extractTitle, TEMPLATES } from "@/lib/templates";
import { getLLMProvider, LLMRefusalError } from "@/lib/llm";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import {
  AuditAction,
  DocumentSource,
  OutputType,
  Tone,
} from "@/generated/prisma/enums";

export const runtime = "nodejs";
export const maxDuration = 300;

const bodySchema = z
  .object({
    workspaceId: z.string().min(1),
    projectId: z.string().min(1).nullish(),
    documentId: z.string().min(1).nullish(),
    text: z.string().min(1).max(500_000).nullish(),
    type: z.enum(OutputType),
    tone: z.enum(Tone).default(Tone.DETAILED),
    extraInstruction: z.string().max(2_000).nullish(),
  })
  .refine((b) => Boolean(b.documentId) || Boolean(b.text?.trim()), {
    message: "Provide pasted text or a document to generate from.",
  });

function sse(payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();
  try {
    const { userId } = await requireUser();
    const json = await req.json().catch(() => null);
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const body = parsed.data;

    const { plan } = await requireWorkspaceMember(userId, body.workspaceId);

    // --- Rate limiting & abuse protection (counts attempts, not successes) ---
    const rate = await checkGenerationRateLimit(userId, body.workspaceId);
    if (!rate.ok) {
      return Response.json(
        { error: rate.reason },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }
    await recordGenerationAttempt(userId, body.workspaceId);

    // --- Plan gates ---
    if (!canUseOutputType(plan, body.type)) {
      throw new HttpError(
        403,
        `${TEMPLATES[body.type].label} generation isn't available on the ${limitsFor(plan).label} plan. Upgrade to unlock it.`,
      );
    }
    const used = await generationsUsedThisMonth(body.workspaceId);
    if (!withinMonthlyGenerationLimit(plan, used)) {
      throw new HttpError(
        403,
        `You've used all ${limitsFor(plan).generationsPerMonth} generations included in the ${limitsFor(plan).label} plan this month. Upgrade for more.`,
      );
    }

    // --- Resolve project (must belong to this workspace) ---
    let projectId: string | null = null;
    let projectName: string | null = null;
    if (body.projectId) {
      const project = await prisma.project.findFirst({
        where: { id: body.projectId, workspaceId: body.workspaceId },
      });
      if (!project) throw new HttpError(404, "Project not found.");
      projectId = project.id;
      projectName = project.name;
    }

    // --- Resolve source content ---
    let documentId: string;
    let sanitizedText: string;
    let truncated = false;
    if (body.documentId) {
      const doc = await prisma.document.findFirst({
        where: { id: body.documentId, workspaceId: body.workspaceId },
      });
      if (!doc) throw new HttpError(404, "Document not found.");
      documentId = doc.id;
      const result = sanitizeUserContent(decryptText(doc.contentEncrypted));
      sanitizedText = result.text;
      truncated = result.truncated;
    } else {
      const result = sanitizeUserContent(body.text!);
      if (!result.text) throw new HttpError(400, "The pasted text is empty.");
      sanitizedText = result.text;
      truncated = result.truncated;
      const doc = await prisma.document.create({
        data: {
          workspaceId: body.workspaceId,
          projectId,
          source: DocumentSource.PASTE,
          contentEncrypted: encryptText(result.text),
          contentHash: sha256(result.text),
          sizeBytes: Buffer.byteLength(result.text, "utf8"),
        },
      });
      documentId = doc.id;
    }

    const { system, prompt } = buildPrompt({
      type: body.type,
      tone: body.tone,
      sanitizedContent: sanitizedText,
      projectName,
      extraInstruction: body.extraInstruction ?? null,
    });

    const provider = getLLMProvider();
    const ip = clientIp(req.headers);

    // --- Stream generation as SSE ---
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let content = "";
        try {
          if (truncated) {
            controller.enqueue(
              encoder.encode(
                sse({ notice: "Input was very long and has been truncated." }),
              ),
            );
          }
          for await (const delta of provider.streamGenerate({ system, prompt })) {
            content += delta;
            controller.enqueue(encoder.encode(sse({ delta })));
          }
          if (!content.trim()) {
            throw new Error("The model returned an empty response.");
          }

          const output = await prisma.generatedOutput.create({
            data: {
              workspaceId: body.workspaceId,
              projectId,
              documentId,
              createdById: userId,
              type: body.type,
              tone: body.tone,
              title: extractTitle(content, TEMPLATES[body.type].label),
              content,
              model: `${provider.name}/${provider.model}`,
            },
          });
          await recordGeneration(userId, body.workspaceId);
          await audit({
            workspaceId: body.workspaceId,
            userId,
            action: AuditAction.GENERATION,
            metadata: {
              outputId: output.id,
              type: body.type,
              tone: body.tone,
              model: output.model,
            },
            ip,
          });

          controller.enqueue(encoder.encode(sse({ done: true, outputId: output.id })));
        } catch (error) {
          const message =
            error instanceof LLMRefusalError
              ? error.message
              : "Generation failed. Please try again.";
          logger.error("generation_failed", error, {
            workspaceId: body.workspaceId,
            type: body.type,
          });
          controller.enqueue(encoder.encode(sse({ error: message })));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    logger.error("generate_route_error", error);
    return Response.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
