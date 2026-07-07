import Link from "next/link";

const OUTPUT_TYPES = [
  {
    title: "PRDs",
    text: "Problem, goals, requirements, edge cases, risks, and success metrics — complete and structured.",
  },
  {
    title: "User stories",
    text: "Grouped by theme, in classic As-a / I-want / So-that form with acceptance criteria.",
  },
  {
    title: "Acceptance criteria",
    text: "Given / When / Then Gherkin criteria, including negative and error cases.",
  },
  {
    title: "Jira tickets",
    text: "One copy-ready ticket per work item: story, context, AC, tech notes, priority, QA notes.",
  },
  {
    title: "Sprint plans",
    text: "A realistic sprint goal with prioritized scope, dependencies, and risks.",
  },
  {
    title: "Release notes",
    text: "Customer-facing notes plus internal rollout details, straight from your changelog notes.",
  },
  {
    title: "Figma design prompts",
    text: "Detailed design briefs with layout, components, states, UX copy, and accessibility notes.",
  },
  {
    title: "QA test cases",
    text: "Structured test cases covering happy paths, edge cases, and error handling.",
  },
  {
    title: "Stakeholder summaries",
    text: "Outcome-first TL;DRs with decisions, risks, asks, and next steps for leadership.",
  },
];

const EXAMPLE_OUTPUT = `# PRD: Self-serve CSV import

## Problem
Ops teams currently email spreadsheets to support to get data
into the platform, causing 2–3 day delays.

## Goals
- Let workspace admins import CSVs without support involvement
- Validate rows before anything is written

## User Stories
- As an admin, I want to upload a CSV and map columns,
  so that I can import records myself.

## Open Questions
- What is the maximum expected file size?
- **Assumption:** imports are limited to admins only.`;

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center">
        <p className="mx-auto mb-4 w-fit rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          For PMs, POs, BAs, and founders
        </p>
        <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Turn messy meetings into{" "}
          <span className="text-indigo-600">production-ready product docs</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
          Paste a meeting transcript, customer feedback, or raw notes — PM
          Copilot turns them into PRDs, user stories, Jira tickets, sprint
          plans, QA test cases, and more. In seconds, not afternoons.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Start free — 3 generations/month
          </Link>
          <Link
            href="/pricing"
            className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            See pricing
          </Link>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Sign in with Google · No credit card required
        </p>
      </section>

      {/* Example */}
      <section className="border-y border-slate-100 bg-slate-50 py-16">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              From raw notes to a structured document
            </h2>
            <p className="mt-3 text-slate-600">
              PM Copilot never invents decisions. It works strictly from your
              source material, labels its assumptions, and lists open questions
              instead of guessing — so the output is a draft you can trust and
              refine.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-slate-600">
              <li className="flex gap-2">
                <span className="text-indigo-600">✓</span> Streamed live as it&apos;s
                generated, then fully editable
              </li>
              <li className="flex gap-2">
                <span className="text-indigo-600">✓</span> Four tones: concise,
                detailed, technical, executive-friendly
              </li>
              <li className="flex gap-2">
                <span className="text-indigo-600">✓</span> Copy as markdown or
                export .md / .pdf / .csv
              </li>
            </ul>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
              <span className="ml-2 text-xs text-slate-400">
                Generated PRD (excerpt)
              </span>
            </div>
            <pre className="overflow-x-auto p-4 text-xs leading-relaxed text-slate-700">
              {EXAMPLE_OUTPUT}
            </pre>
          </div>
        </div>
      </section>

      {/* Output types */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-bold text-slate-900">
          Nine document types, one paste
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-slate-600">
          Every output follows the structure your team already expects.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {OUTPUT_TYPES.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 p-5 transition hover:border-indigo-200 hover:shadow-sm"
            >
              <h3 className="font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-sm text-slate-500">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Privacy */}
      <section className="border-t border-slate-100 bg-slate-50 py-16">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-2xl font-bold text-slate-900">
            Privacy-first by design
          </h2>
          <p className="mt-3 text-slate-600">
            Your transcripts and notes are encrypted at rest (AES-256-GCM),
            uploaded files are parsed in memory and never stored, and your
            content is never used to train AI models. Set a retention window
            and your data deletes itself.
          </p>
          <Link
            href="/login"
            className="mt-8 inline-block rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Try PM Copilot free
          </Link>
        </div>
      </section>
    </div>
  );
}
