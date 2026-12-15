# PMDeck

PMDeck turns meeting notes, customer feedback, and transcripts into editable product documents. Choose a format and tone, then review the draft with your team.

## Try the demo

Select **Try examples** on the homepage to compare four drafts from the same meeting. Switch between a product requirements document (PRD), user stories, acceptance criteria, and QA test cases. No sign-in or AI calls are required.

![A meeting transcript alongside three QA test cases for sharing a dashboard](portfolio/pmdeck-qa.png)

[Desktop preview](portfolio/pmdeck-desktop.png) · [Mobile preview](portfolio/pmdeck-mobile.png) · [Acceptance criteria](portfolio/pmdeck-acceptance-criteria.png)

## Inside the app

- Sign in with Google to organize drafts by project and workspace.
- Paste notes, edit drafts, and copy Markdown on every plan.
- Pro and Team unlock all nine document types, file uploads, PDF and Markdown downloads, and CSV exports for stories, tickets, and test cases.

**Stripe runs in test mode only.** Simulated upgrades unlock features without charging a card. The [monthly AI limits](src/lib/demo.ts) are 3 requests per account and 30 across the database, regardless of plan. Regenerations and failures after reservation count. Limits reset on the first of each month (UTC).

Use sample data when trying the app. Generation sends source text to the configured AI provider and may incur API costs. PMDeck encrypts stored source text, discards uploaded files after extraction, and saves generated drafts as editable text.

## Run locally

Use Node.js 24, npm, and PostgreSQL. From a fresh checkout, install dependencies and create a local configuration file.

```sh
npm ci
cp -n .env.example .env
```

Follow the comments in [`.env.example`](.env.example) to configure PostgreSQL, Google OAuth, and the authentication and encryption keys. Set one AI provider key for generation. Stripe test credentials are only needed for billing.

Register `http://localhost:3000/api/auth/callback/google` as a Google OAuth redirect URI. Then apply the database migrations and start the app.

```sh
npx prisma migrate deploy
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm test`, `npm run lint`, and `npm run build` to check your changes.

## Deploy on Vercel

1. Import the repository and set environment variables **before the first build**. Use a pooled PostgreSQL connection for `DATABASE_URL` and the deployed HTTPS origin for `NEXT_PUBLIC_APP_URL`.
2. Apply `npx prisma migrate deploy` to the target database. Keep the original `ENCRYPTION_KEY` when reusing existing data.
3. Register the deployed origin followed by `/api/auth/callback/google` in Google OAuth. Set `CRON_SECRET` for the [daily retention job](vercel.json).
4. For test billing, point a Stripe sandbox webhook at `/api/webhooks/stripe` on the deployed domain. Subscribe to `checkout.session.completed`, `customer.subscription.updated`, and `customer.subscription.deleted`. Use that endpoint’s signing secret for `STRIPE_WEBHOOK_SECRET`.

## Built with

Next.js App Router, TypeScript, Tailwind CSS, Auth.js, Prisma, PostgreSQL, Anthropic or OpenAI, Stripe, and Vitest.
