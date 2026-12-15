import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDefaultWorkspace } from "@/lib/authz";
import { getDemoUsage } from "@/lib/demo-usage";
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

  const preference = (await cookies()).get("pmdeck-workspace")?.value;
  const { workspace, membership, plan, workspaces } = await getDefaultWorkspace(userId, preference);
  await purgeExpiredLazily(workspace.id, workspace.dataRetentionDays);
  const { used, siteExhausted } = await getDemoUsage(userId);
  const limits = limitsFor(plan);

  return {
    userId,
    userName: session.user?.name ?? null,
    userEmail: session.user?.email ?? null,
    userImage: session.user?.image ?? null,
    workspace,
    workspaces,
    membership,
    plan,
    limits,
    generationsUsed: used,
    siteExhausted,
  };
}
