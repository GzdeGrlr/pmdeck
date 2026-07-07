import { NextRequest } from "next/server";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { canExport, limitsFor, type ExportFormat } from "@/lib/plans";
import { slugifyFilename } from "@/lib/export/markdown";
import { outputToCsv, CSV_EXPORTABLE_TYPES } from "@/lib/export/csv";
import { markdownToPdfBuffer } from "@/lib/export/pdf";
import { TEMPLATES } from "@/lib/templates";
import { audit, clientIp } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction } from "@/generated/prisma/enums";

export const runtime = "nodejs";
export const maxDuration = 60;

const FORMATS: ExportFormat[] = ["md", "pdf", "csv"];

export async function GET(
  req: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  try {
    const { userId } = await requireUser();
    const { id } = await props.params;

    const format = req.nextUrl.searchParams.get("format") as ExportFormat | null;
    if (!format || !FORMATS.includes(format)) {
      throw new HttpError(400, "format must be one of: md, pdf, csv.");
    }

    const output = await prisma.generatedOutput.findUnique({ where: { id } });
    if (!output) throw new HttpError(404, "Output not found.");
    // Tenancy check — throws 404 for non-members so ids can't be probed.
    const { plan } = await requireWorkspaceMember(userId, output.workspaceId);

    if (!canExport(plan, format)) {
      throw new HttpError(
        403,
        `.${format} export isn't available on the ${limitsFor(plan).label} plan. Upgrade to unlock it.`,
      );
    }
    if (format === "csv" && !CSV_EXPORTABLE_TYPES.includes(output.type)) {
      throw new HttpError(
        400,
        "CSV export is available for Jira tickets, QA test cases, and user stories.",
      );
    }

    let body: Buffer | string;
    let contentType: string;
    if (format === "md") {
      body = output.content;
      contentType = "text/markdown; charset=utf-8";
    } else if (format === "csv") {
      body = outputToCsv(output.type, output.content);
      contentType = "text/csv; charset=utf-8";
    } else {
      body = await markdownToPdfBuffer(output.content, {
        typeLabel: TEMPLATES[output.type].label,
        createdAt: output.createdAt,
        model: output.model,
      });
      contentType = "application/pdf";
    }

    await audit({
      workspaceId: output.workspaceId,
      userId,
      action: AuditAction.EXPORT,
      metadata: { outputId: output.id, format, type: output.type },
      ip: clientIp(req.headers),
    });

    const filename = slugifyFilename(output.title, format);
    return new Response(body as BodyInit, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    logger.error("export_route_error", error);
    return Response.json({ error: "Export failed." }, { status: 500 });
  }
}
