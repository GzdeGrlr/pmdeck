"use client";

import { useState } from "react";
import { Arrow } from "./brand";

const notes = [
  ["M", "Maya", "09:41", "Teams keep asking for a way to share dashboards with clients who don’t have an account."],
  ["J", "James", "09:42", "Let’s add a read-only link. Only admins should be able to create or revoke it."],
  ["M", "Maya", "09:43", "Agreed. We still need to decide when those links expire."],
];

const examples = [
  {
    name: "PRD", title: "Dashboard sharing",
    sections: [
      ["Problem", "Teams need to share dashboards with clients who don’t have an account."],
      ["Requirements", "Admins can create and revoke links. Anyone with an active link can view the dashboard without signing in."],
      ["Open question", "How long should a shared link stay active?"],
    ],
  },
  {
    name: "User stories", title: "Sharing with clients",
    sections: [
      ["US-1 · Share a dashboard", "As an admin, I want to create a read-only link so I can share a dashboard with a client."],
      ["US-2 · Review the dashboard", "As a client, I want to open the link without signing in so I can review the dashboard right away."],
      ["US-3 · End access", "As an admin, I want to revoke the link when our work together ends."],
    ],
  },
  {
    name: "Acceptance criteria", title: "Who can access a dashboard?",
    sections: [
      ["AC-1 · Guest access", "Given an active link, when a signed-out client opens it, then the dashboard loads in read-only mode."],
      ["AC-2 · Admin permissions", "Given a non-admin member, when they open sharing settings, then they cannot create or revoke a link."],
      ["AC-3 · Revoked link", "Given a revoked link, when a client reopens it, then they see an access message and no dashboard data."],
    ],
  },
  {
    name: "QA test cases", title: "Test shared dashboard links",
    sections: [
      ["TC-1 · Open a valid link", "Create a link as an admin. Open it in a private window. Expect the charts to load without a login prompt or edit controls."],
      ["TC-2 · Check member permissions", "Open the same dashboard as a regular member. Verify that link creation and revocation are unavailable."],
      ["TC-3 · Reopen a revoked link", "Revoke the link as an admin. Refresh the private window. Verify that the charts disappear and an access message appears."],
    ],
  },
];

export function DocumentDemo() {
  const [selected, setSelected] = useState(0);
  const example = examples[selected];

  return (
    <section id="example" aria-label="Interactive document examples" className="demo-frame">
      <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white text-left md:grid-cols-2">
        <div
          role="group"
          aria-label="Sample document type"
          className="order-2 grid grid-cols-2 gap-1 border-y border-slate-200 bg-white p-2 sm:flex sm:justify-center sm:gap-2 sm:p-3 md:order-first md:col-span-2 md:border-t-0"
        >
          {examples.map(({ name }, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
              className="min-h-11 rounded-lg px-1 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 aria-pressed:bg-indigo-100 aria-pressed:text-indigo-700 sm:min-h-9 sm:px-4 sm:text-sm"
            >
              {name}
            </button>
          ))}
        </div>
        <div className="relative order-first bg-slate-50/70 p-5 sm:p-8 md:order-none md:border-r md:border-slate-200">
          <h2 className="mb-6 flex items-center gap-2 text-sm font-semibold">
            <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" strokeLinecap="round" strokeWidth="2" className="text-indigo-600">
              <path d="M2 9v2m4-6v10m4-13v16m4-12v8m4-6v4" />
            </svg>
            Meeting transcript
          </h2>
          <div className="space-y-5">
            {notes.map(([initial, name, time, line]) => (
              <div key={time} className="flex gap-3">
                <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${initial === "M" ? "bg-violet-100 text-violet-700" : "bg-orange-100 text-orange-800"}`}>{initial}</span>
                <div>
                  <strong className="text-sm font-semibold">{name}</strong>
                  <span className="ml-2 text-xs text-slate-500">{time}</span>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{line}</p>
                </div>
              </div>
            ))}
          </div>
          <span className="absolute top-1/2 right-0 hidden size-11 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-4 border-white bg-indigo-600 text-white shadow-lg md:flex"><Arrow /></span>
        </div>
        <div aria-live="polite" className="order-last p-5 sm:p-8 md:pl-10">
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="shrink-0 text-indigo-600" aria-hidden="true">
              <path d="M4 4a2 2 0 0 1 2-2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM14 2v6h6M8 12h8m-8 4h6"/>
            </svg>
            {example.title}
          </h2>
          {example.sections.map(([label, body]) => (
            <div key={label} className="mt-4 text-sm leading-relaxed">
              <h3 className="font-semibold">{label}</h3>
              <p className="mt-1 text-slate-600">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
