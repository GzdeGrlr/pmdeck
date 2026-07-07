# PM Copilot

Turn messy meetings into production-ready product docs. PM Copilot is a multi-tenant SaaS that transforms meeting transcripts, customer feedback, and raw notes into structured product documentation: PRDs, user stories, acceptance criteria, Jira tickets, sprint plans, release notes, Figma design prompts, QA test cases, and stakeholder summaries.

## Tech stack

- **Next.js 15** (App Router) + TypeScript + Tailwind CSS v4
- **Prisma** + PostgreSQL (Neon)
- **Auth.js (NextAuth v5)** — Google OAuth, JWT sessions
- **Stripe** — Checkout, Billing Portal, webhooks (Free / Pro $19 / Team $49)
- **LLM abstraction** — Anthropic (default) and OpenAI adapters behind one `LLMProvider` interface, streamed over SSE
- **Vitest** — unit and route-handler tests
- Serverless-safe throughout: in-memory file parsing, pure-JS PDF export, DB-backed rate limiting

## Getting started

### 1. Install

```bash
npm install
```

### 2. Configure environment

```bash
copy .env.example .env
```

Fill in every value in `.env`:

| Variable | Where to get it |
| --- | --- |
| `DATABASE_URL` | [neon.tech](https://neon.tech) → create a project → copy the **pooled** connection string |
| `AUTH_SECRET` | `npx auth secret` or `openssl rand -base64 32` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth client (web). Add redirect URI `http://localhost:3000/api/auth/callback/google` |
| `LLM_PROVIDER` | `anthropic` (default) or `openai` |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | Provider dashboards (only the active provider's key is required) |
| `STRIPE_SECRET_KEY` | [Stripe dashboard](https://dashboard.stripe.com) (test mode for dev) |
| `STRIPE_PRICE_PRO` / `STRIPE_PRICE_TEAM` | Create two recurring monthly Prices ($19, $49) in Stripe → copy the `price_...` ids |
| `STRIPE_WEBHOOK_SECRET` | From `stripe listen` (dev, see below) or the dashboard webhook endpoint (prod) |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` — encrypts document content at rest |
| `CRON_SECRET` | Any random string — protects the retention cron route |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` in dev; your production URL on Vercel |

### 3. Create the database schema

```bash
npm run db:migrate
```

### 4. Run

```bash
npm run dev
```

Sign in at [http://localhost:3000](http://localhost:3000) with Google — a personal workspace is created automatically on first sign-in.

### 5. Stripe webhooks in development

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`. Test upgrades with card `4242 4242 4242 4242`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm test` | Run the Vitest suite |
| `npm run db:migrate` | Create/apply Prisma migrations |
| `npm run db:studio` | Browse the database |

## Architecture

```
src/
  middleware.ts            # edge session check for /(app) routes
  auth.ts / auth.config.ts # Auth.js: Google OAuth, workspace bootstrap
  app/
    (marketing)/           # public landing + pricing
    (app)/                 # dashboard, projects, generate, outputs, settings
    api/
      generate/            # SSE streaming generation (rate-limited, plan-gated)
      upload/              # in-memory file parsing (Pro+)
      outputs/[id]/        # save / delete / export (md, pdf, csv)
      projects/            # project CRUD (plan-gated count)
      billing/             # Stripe checkout + portal
      webhooks/stripe/     # subscription state source of truth
      workspace/           # settings, members, delete-my-data flows
      cron/retention/      # scheduled data-retention purge (vercel.json)
  lib/
    plans.ts               # single source of truth for plan limits/gates
    authz.ts               # requireWorkspaceMember tenancy checks (404 for non-members)
    rate-limit.ts          # DB-backed sliding windows + abuse cooldown
    sanitize.ts            # control-char stripping + prompt-injection fencing
    crypto.ts              # AES-256-GCM encryption at rest
    llm/                   # LLMProvider interface + Anthropic/OpenAI adapters
    templates/             # per-output-type prompt structures
    export/                # markdown/csv/pdf generation
    retention.ts           # data-retention purge (lazy + cron)
    audit.ts / logger.ts   # content-free audit trail and logs
```

## Security posture

- API keys and secrets are server-only; content is never sent to providers from the browser
- Zod validation on every route input; uploads capped at 10 MB with extension + MIME + magic-byte checks
- Pasted/extracted text encrypted at rest (AES-256-GCM); raw uploaded files never stored
- Server-side workspace authorization on every resource; non-members get 404, not 403
- Per-user and per-workspace rate limits plus a burst-abuse cooldown
- Audit log for logins, uploads, generations, exports, billing, member and data changes — never content
- User content is fenced in `<user_content>` delimiters and treated as data, not instructions
- Delete-my-data and delete-workspace flows (owner-only, name confirmation) + optional automatic retention purge

## Deploying to Vercel

1. Push the repo to GitHub and import it in Vercel.
2. Set all env vars from `.env.example` (use the Neon **pooled** URL and your production `NEXT_PUBLIC_APP_URL`).
3. Add the Google OAuth redirect URI for your production domain.
4. Create a Stripe webhook endpoint pointing to `https://<your-domain>/api/webhooks/stripe` (events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`) and set its signing secret.
5. `vercel.json` already schedules the retention cron (`/api/cron/retention`, daily at 03:00 UTC); set `CRON_SECRET` in Vercel.
