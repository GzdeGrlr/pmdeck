import { DEMO } from "@/lib/demo";
import { auth } from "@/auth";
import Link from "next/link";

export const metadata = { title: "Pricing" };

const TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    blurb: "Try the core workflow on your own notes.",
    cta: "Start free",
    highlight: false,
    features: [
      "PRD, user stories, acceptance criteria, stakeholder summary",
      "Paste text input",
      "2 projects",
      "Copy as markdown",
      "Encrypted at rest",
    ],
  },
  {
    name: "Pro",
    price: "$19",
    period: "per month",
    blurb: "For individual PMs shipping every sprint.",
    cta: "Try Pro checkout",
    highlight: true,
    features: [
      "All 9 output types (Jira, sprint plans, QA, release notes, Figma prompts)",
      "File uploads (.txt, .docx, .pdf, .csv)",
      "50 projects",
      "Export .md / .pdf / .csv",
      "Jira-ready ticket copy",
    ],
  },
  {
    name: "Team",
    price: "$49",
    period: "per month",
    blurb: "For product teams working in one workspace.",
    cta: "Try Team checkout",
    highlight: false,
    features: [
      "Everything in Pro",
      "Shared workspace with up to 10 members",
      "Owner / Admin / Member roles",
      "Unlimited projects",
      "Workspace audit log",
    ],
  },
];

export default async function PricingPage() {
  const session = await auth();
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-center text-4xl font-bold tracking-tight sm:text-5xl text-slate-900">
        Explore the demo plans
      </h1>
      <p className="mx-auto mt-2 max-w-xl text-center text-slate-600">
        Try Stripe test checkout to explore paid features. All plans share the
        same limit of {DEMO.perAccount} AI requests per account each month, subject to the site’s monthly cap.
      </p>

      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`relative flex flex-col rounded-2xl border bg-white p-7 ${
              tier.highlight
                ? "border-indigo-300 shadow-lg shadow-indigo-100 ring-1 ring-indigo-200"
                : "border-slate-200"
            }`}
          >
            {tier.highlight && (
              <p className="absolute -top-3 left-6 w-fit rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                All templates
              </p>
            )}
            <h2 className="text-lg font-bold text-slate-900">{tier.name}</h2>
            <p className="mt-1 text-sm text-slate-500">{tier.blurb}</p>
            <p className="mt-4">
              <span className="text-4xl font-bold text-slate-900">
                {tier.price}
              </span>{" "}
              <span className="text-sm text-slate-500">{tier.period}</span>
            </p>
            <ul className="mt-6 flex-1 space-y-2.5">
              {tier.features.map((feature) => (
                <li key={feature} className="flex gap-2 text-sm text-slate-600">
                  <span className="mt-0.5 shrink-0 text-indigo-600">✓</span>
                  {feature}
                </li>
              ))}
            </ul>
            <Link
              href={session?.user ? (tier.name === "Free" ? "/dashboard" : "/settings/billing") : "/login"}
              className={`mt-8 rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition ${
                tier.highlight
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {session?.user ? (tier.name === "Free" ? "Go to dashboard" : "View demo billing") : tier.cta}
            </Link>
          </div>
        ))}
      </div>

      <p className="mt-10 text-center text-xs text-slate-500">
        Sample prices in USD. Use Stripe test cards only. Never enter real payment details.
      </p>
    </div>
  );
}
