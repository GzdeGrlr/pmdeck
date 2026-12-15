import { auth } from "@/auth";
import { HeroArt } from "@/components/hero-art";
import { DocumentDemo } from "@/components/document-demo";
import { Arrow } from "@/components/brand";
import Link from "next/link";

const OUTPUT_TYPES = [
  {
    title: "PRDs",
    text: "Problem, goals, requirements, edge cases, risks, and success metrics — complete and structured.",
  },
  {
    title: "User stories",
    text: "Group stories by theme and give each one acceptance criteria.",
  },
  {
    title: "Acceptance criteria",
    text: "Given / When / Then Gherkin criteria, including negative and error cases.",
  },
  {
    title: "Jira tickets",
    text: "Give each task a priority, acceptance criteria, and notes for engineering and QA.",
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
    text: "Brief leadership on outcomes, decisions, risks, and next steps.",
  },
];

export default async function LandingPage() {
  const session = await auth();
  const start = session?.user ? "/generate" : "/login";
  return (
    <>
      <div className="hero-wash overflow-hidden px-4 pb-16 sm:pb-24">
        <section className="relative mx-auto max-w-6xl pt-14 pb-12 text-center sm:pt-12 sm:pb-12">
          <HeroArt />
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm shadow-indigo-100">
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="currentColor">
              <path d="M8 2Q9 10 16 11Q9 12 8 20Q7 12 0 11Q7 10 8 2M16 0Q16 4 20 5Q16 6 16 10Q15 6 12 5Q15 4 16 0"/>
            </svg>
            AI for product teams
          </p>
          <h1 className="hero-title">
            Turn messy meetings<br />into <span>product docs.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[570px] text-base leading-relaxed text-slate-600 sm:text-lg">
            Paste a transcript, customer feedback, or rough notes. PMDeck turns them into editable PRDs, user stories, and Jira tickets.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 text-sm sm:text-base">
            <Link href={start} className="primary-action px-5 py-3 sm:px-6">
              {session?.user ? "Create a document" : "Start for free"} <Arrow />
            </Link>
            <a href="#example" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold shadow-sm transition hover:border-indigo-300 sm:px-6">
              Try examples
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>
            </a>
          </div>
          {!session?.user && <p className="mt-4 text-xs text-slate-500">Explore four examples without signing in</p>}
        </section>
        <DocumentDemo />
      </div>
      <section id="templates" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-16 sm:py-24">
        <h2 className="text-center text-3xl font-bold tracking-tight sm:text-4xl">One meeting, nine document types</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-slate-600">
          Choose a template and tone, then edit the draft or copy it as Markdown.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {OUTPUT_TYPES.map((item, index) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 p-6">
              <h3 className="flex items-center gap-3 font-semibold tracking-tight">
                <span className="text-xs font-semibold text-indigo-600" aria-hidden="true">0{index + 1}</span>
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.text}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="hero-wash border-t border-slate-100 px-5 py-16 text-center">
        <h2 className="text-3xl font-bold tracking-tight">Your notes stay under your control</h2>
        <p className="mx-auto mt-4 max-w-xl leading-relaxed text-slate-600">
          PMDeck encrypts your source text and discards the original file after reading it. Set a retention period to delete old content automatically.
        </p>
        <Link href={start} className="primary-action mt-7 px-6 py-3">
          {session?.user ? "New document" : "Try PMDeck free"} <Arrow />
        </Link>
      </section>
    </>
  );
}
