"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

interface Props {
  workspaceId: string;
  plan: "FREE" | "PRO" | "TEAM";
  status: string;
  currentPeriodEnd: string | null;
  hasBillingAccount: boolean;
  canManageBilling: boolean;
}

const UPGRADE_OPTIONS = [
  {
    plan: "PRO" as const,
    label: "Pro",
    price: "$19/mo",
    blurb: "File uploads, all output types, PDF/CSV export, 300 generations.",
  },
  {
    plan: "TEAM" as const,
    label: "Team",
    price: "$49/mo",
    blurb: "Everything in Pro plus shared workspace, roles, audit logs, 1000 generations.",
  },
];

export function BillingPanel({
  workspaceId,
  plan,
  status,
  currentPeriodEnd,
  hasBillingAccount,
  canManageBilling,
}: Props) {
  const searchParams = useSearchParams();
  const checkout = searchParams.get("checkout");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startCheckout(targetPlan: "PRO" | "TEAM") {
    setBusy(targetPlan);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId, plan: targetPlan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't start checkout.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start checkout.");
      setBusy(null);
    }
  }

  async function openPortal() {
    setBusy("portal");
    setError(null);
    try {
      const res = await fetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't open the billing portal.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't open the billing portal.");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {checkout === "success" && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Payment received — your plan will update within a few seconds once
          Stripe confirms the subscription. Refresh if you don&apos;t see it yet.
        </div>
      )}
      {checkout === "canceled" && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Checkout canceled — no changes were made.
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">Current plan</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <p className="text-2xl font-bold text-slate-900">
            {plan === "FREE" ? "Free" : plan === "PRO" ? "Pro" : "Team"}
          </p>
          {plan !== "FREE" && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                ["active", "trialing"].includes(status)
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {status}
            </span>
          )}
        </div>
        {currentPeriodEnd && plan !== "FREE" && (
          <p className="mt-1 text-xs text-slate-400">
            Current period ends {new Date(currentPeriodEnd).toLocaleDateString()}
          </p>
        )}
        {hasBillingAccount && canManageBilling && (
          <button
            onClick={() => void openPortal()}
            disabled={busy !== null}
            className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
          >
            {busy === "portal" ? "Opening…" : "Manage billing / change plan"}
          </button>
        )}
        {!canManageBilling && (
          <p className="mt-3 text-xs text-slate-400">
            Only workspace owners and admins can change billing.
          </p>
        )}
      </div>

      {canManageBilling && plan !== "TEAM" && (
        <div className="grid gap-4 sm:grid-cols-2">
          {UPGRADE_OPTIONS.filter((o) => o.plan !== plan).map((option) => (
            <div
              key={option.plan}
              className="flex flex-col rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-baseline justify-between">
                <p className="text-lg font-bold text-slate-900">{option.label}</p>
                <p className="text-sm font-semibold text-indigo-600">
                  {option.price}
                </p>
              </div>
              <p className="mt-1 flex-1 text-sm text-slate-500">{option.blurb}</p>
              <button
                onClick={() => void startCheckout(option.plan)}
                disabled={busy !== null}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-40"
              >
                {busy === option.plan
                  ? "Redirecting…"
                  : `Upgrade to ${option.label}`}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
