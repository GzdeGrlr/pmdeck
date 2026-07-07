import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getWorkspaceContext } from "@/lib/workspace-context";
import { BillingPanel } from "@/components/billing-panel";
import { Role } from "@/generated/prisma/enums";

export const metadata = { title: "Billing" };

export default async function BillingPage() {
  const ctx = await getWorkspaceContext();
  const subscription = await prisma.subscription.findUnique({
    where: { workspaceId: ctx.workspace.id },
  });

  const canManageBilling =
    ctx.membership.role === Role.OWNER || ctx.membership.role === Role.ADMIN;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">Usage this month</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">
          {ctx.generationsUsed}
          <span className="text-base font-normal text-slate-400">
            {" "}
            / {ctx.limits.generationsPerMonth} generations
          </span>
        </p>
      </div>
      <Suspense>
        <BillingPanel
          workspaceId={ctx.workspace.id}
          plan={ctx.plan}
          status={subscription?.status ?? "active"}
          currentPeriodEnd={subscription?.currentPeriodEnd?.toISOString() ?? null}
          hasBillingAccount={Boolean(subscription?.stripeCustomerId)}
          canManageBilling={canManageBilling}
        />
      </Suspense>
    </div>
  );
}
