import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import type { AuditAction } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

export interface AuditEntry {
  workspaceId: string;
  userId?: string | null;
  action: AuditAction;
  /** Identifiers and labels only — never document/transcript content. */
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
}

/**
 * Writes an audit log entry. Failures are logged but never break the
 * user-facing action.
 */
export async function audit(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        workspaceId: entry.workspaceId,
        userId: entry.userId ?? null,
        action: entry.action,
        metadata: entry.metadata,
        ip: entry.ip ?? null,
      },
    });
  } catch (error) {
    logger.error("audit_log_write_failed", error, {
      action: entry.action,
      workspaceId: entry.workspaceId,
    });
  }
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers): string | null {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return headers.get("x-real-ip");
}
