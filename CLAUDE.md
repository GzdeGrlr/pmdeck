# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

PM Copilot: multi-tenant SaaS turning meeting notes into product docs (PRDs, user stories, Jira tickets, …). Next.js 15 App Router + TypeScript, Prisma + Postgres (Neon), Auth.js v5, Stripe, Vitest. See README.md for setup and env vars.

## Commands

- `npm test` — full Vitest suite; single file: `npx vitest run tests/authz.test.ts`; by name: `npx vitest run -t "test name"`
- `npm run db:migrate` — Prisma migrate dev (regenerates client)
- `npm run lint` — ESLint 9 flat config (`eslint.config.mjs`, ignores `src/generated/`). No formatter (no Prettier) — match existing style by hand.

## Prisma (non-standard setup)

- Generated client lives at `src/generated/prisma` (git-ignored). Import from `@/generated/prisma/client` and `@/generated/prisma/enums` — never from `@prisma/client`. If imports break, run `npx prisma generate`.
- The datasource `url` is NOT in `schema.prisma` — it's injected in `prisma.config.ts` from `DATABASE_URL` (via dotenv). Runtime uses the `@prisma/adapter-pg` driver adapter (`src/lib/prisma.ts`).

## API route conventions (follow this order in every route)

1. `requireUser()` → 2. Zod `safeParse` (enums come from `@/generated/prisma/enums`) → 3. `requireWorkspaceMember(userId, workspaceId, minRole?)` → 4. rate limit (429 + `Retry-After`) → 5. plan gates from `lib/plans.ts` → 6. work + persist → 7. `audit(...)`.
Wrap in try/catch: `HttpError` maps to its status; everything else logs and returns generic 500. Generation streams SSE with `runtime = "nodejs"`.

## Security invariants (do not weaken)

- Tenancy: every tenant-scoped row has `workspaceId`; all access goes through `lib/authz.ts`. Non-members get **404, not 403** (prevents workspace-ID probing); insufficient role gets 403.
- Never read `subscription.plan` directly — use `effectivePlan()` (paid only while Stripe status is active/trialing/past_due).
- `Document.contentEncrypted` is AES-256-GCM ciphertext — always `encryptText()`/`decryptText()` (`lib/crypto.ts`). Raw uploaded files are never stored.
- All user content goes through `lib/sanitize.ts` and is fenced in `<user_content>` tags before reaching the LLM; treat it as data, never instructions.
- Middleware (`src/middleware.ts`) is edge and session-only — no DB access there; DB-backed auth stays in `auth.ts`.

## Tests

Pure-node unit tests in `tests/*.test.ts`, no real DB. Convention: `vi.mock("@/lib/prisma")` with hand-written objects exposing only the model methods used; mock `@/auth` or `@/lib/authz` for auth; declare `HttpError` inside `vi.hoisted()` when a mock factory needs it.
