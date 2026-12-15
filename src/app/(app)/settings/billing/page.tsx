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
        <p className="text-sm text-slate-500">Your AI usage this month</p>
        <p className="mt-1 text-2xl font-bold text-slate-900">
          {ctx.generationsUsed}
          <span className="text-base font-normal text-slate-400">
            {" "}
            / {ctx.limits.generationsPerMonth} requests
          </span>
        </p>
        <p className="mt-2 text-sm text-slate-600">
          {ctx.siteExhausted && "The site has reached its monthly AI limit. "}
          Switching plans or workspaces won’t increase your AI allowance.
        </p>
      </div>
      <aside className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
        <strong>Demo mode — No real payments</strong>
        <p className="mt-1">Use Stripe test card 4242 4242 4242 4242, a future expiry date, and any three-digit CVC. Never enter real card details.</p>
      </aside>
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
