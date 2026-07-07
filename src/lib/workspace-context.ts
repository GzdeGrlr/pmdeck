import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDefaultWorkspace } from "@/lib/authz";
import { generationsUsedThisMonth } from "@/lib/rate-limit";
import { limitsFor } from "@/lib/plans";
import { purgeExpiredLazily } from "@/lib/retention";

/**
 * Server-component helper: resolves the signed-in user's default workspace,
 * effective plan, and current usage. Redirects to /login when signed out.
 */
export async function getWorkspaceContext() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");

  const { workspace, membership, plan } = await getDefaultWorkspace(userId);
  await purgeExpiredLazily(workspace.id, workspace.dataRetentionDays);
  const used = await generationsUsedThisMonth(workspace.id);
  const limits = limitsFor(plan);

  return {
    userId,
    userName: session.user?.name ?? null,
    userEmail: session.user?.email ?? null,
    userImage: session.user?.image ?? null,
    workspace,
    membership,
    plan,
    limits,
    generationsUsed: used,
  };
}
