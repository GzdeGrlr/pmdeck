import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

/**
 * Data-retention enforcement: workspaces with dataRetentionDays set have
 * Documents and GeneratedOutputs older than N days purged. Runs lazily on
 * workspace access and in bulk from the Vercel cron route.
 */

export async function purgeExpiredForWorkspace(
  workspaceId: string,
  dataRetentionDays: number,
): Promise<{ documents: number; outputs: number }> {
  const cutoff = new Date(Date.now() - dataRetentionDays * 24 * 60 * 60 * 1000);
  const [documents, outputs] = await prisma.$transaction([
    prisma.document.deleteMany({
      where: { workspaceId, createdAt: { lt: cutoff } },
    }),
    prisma.generatedOutput.deleteMany({
      where: { workspaceId, createdAt: { lt: cutoff } },
    }),
  ]);
  return { documents: documents.count, outputs: outputs.count };
}

/** Best-effort lazy purge — never blocks or breaks the calling page. */
export async function purgeExpiredLazily(
  workspaceId: string,
  dataRetentionDays: number | null,
): Promise<void> {
  if (dataRetentionDays === null) return;
  try {
    await purgeExpiredForWorkspace(workspaceId, dataRetentionDays);
  } catch (error) {
    logger.error("retention_lazy_purge_failed", error, { workspaceId });
  }
}

/** Bulk purge across every workspace with a retention policy (cron). */
export async function purgeAllExpired(): Promise<{
  workspaces: number;
  documents: number;
  outputs: number;
}> {
  const workspaces = await prisma.workspace.findMany({
    where: { dataRetentionDays: { not: null } },
    select: { id: true, dataRetentionDays: true },
  });
  let documents = 0;
  let outputs = 0;
  for (const workspace of workspaces) {
    const result = await purgeExpiredForWorkspace(
      workspace.id,
      workspace.dataRetentionDays!,
    );
    documents += result.documents;
    outputs += result.outputs;
  }
  return { workspaces: workspaces.length, documents, outputs };
}
