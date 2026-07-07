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
      "3 AI generations per month",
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
    cta: "Upgrade to Pro",
    highlight: true,
    features: [
      "300 AI generations per month",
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
    cta: "Upgrade to Team",
    highlight: false,
    features: [
      "1,000 AI generations per month",
      "Everything in Pro",
      "Shared workspace with up to 10 members",
      "Owner / Admin / Member roles",
      "Audit log",
      "Custom templates (coming soon)",
    ],
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-center text-3xl font-bold text-slate-900">
        Simple, usage-honest pricing
      </h1>
      <p className="mx-auto mt-2 max-w-xl text-center text-slate-600">
        Start free. Upgrade when your team needs more generations, uploads, and
        exports. Change or cancel anytime from the billing portal.
      </p>

      <div className="mt-12 grid gap-6 lg:grid-cols-3">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`flex flex-col rounded-2xl border p-6 ${
              tier.highlight
                ? "border-indigo-300 shadow-lg shadow-indigo-100 ring-1 ring-indigo-200"
                : "border-slate-200"
            }`}
          >
            {tier.highlight && (
              <p className="mb-2 w-fit rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                Most popular
              </p>
            )}
            <h2 className="text-lg font-bold text-slate-900">{tier.name}</h2>
            <p className="mt-1 text-sm text-slate-500">{tier.blurb}</p>
            <p className="mt-4">
              <span className="text-4xl font-bold text-slate-900">
                {tier.price}
              </span>{" "}
              <span className="text-sm text-slate-400">{tier.period}</span>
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
              href="/login"
              className={`mt-8 rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition ${
                tier.highlight
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tier.cta}
            </Link>
          </div>
        ))}
      </div>

      <p className="mt-10 text-center text-xs text-slate-400">
        Sign in first — upgrades are handled securely through Stripe from your
        billing settings. Prices in USD.
      </p>
    </div>
  );
}
