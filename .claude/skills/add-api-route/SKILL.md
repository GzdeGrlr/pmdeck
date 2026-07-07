---
name: add-api-route
description: Create or modify an API route handler in PM Copilot. Use whenever adding a new endpoint under src/app/api/ or changing auth/validation/rate-limiting in an existing one — routes must follow the repo's mandatory security pipeline.
---

Every route handler in `src/app/api/**` follows this pipeline, in this exact order (see `src/app/api/generate/route.ts` as the canonical example):

1. `const user = await requireUser()` — throws `HttpError(401)` if unauthenticated.
2. Zod validation: `bodySchema.safeParse(...)`; on failure throw `HttpError(400, ...)`. Build enums from Prisma: `z.enum(OutputType)` imported from `@/generated/prisma/enums`.
3. `const { membership, workspace, plan } = await requireWorkspaceMember(user.id, workspaceId, minRole?)` — returns 404 (not 403) for non-members by design; don't change that.
4. Rate limiting via `lib/rate-limit.ts` if the route does expensive work — return 429 with a `Retry-After` header (not via HttpError).
5. Plan gates from `lib/plans.ts` (`canUseOutputType`, `withinMonthlyGenerationLimit`, project count, etc.). `plan` comes from `effectivePlan()` — never read `subscription.plan` directly.
6. Do the work. Encrypt user content at rest with `encryptText()` before persisting; sanitize + fence anything sent to the LLM via `lib/sanitize.ts`.
7. `await audit(...)` — log the action, never the content.

Wrap the body in try/catch: `HttpError` → `Response.json({ error: e.message }, { status: e.status })`; anything else → `logger` + generic 500. Long-running/streaming routes set `export const runtime = "nodejs"` (and `maxDuration` if needed).

Finish by adding a route test in `tests/` following the existing mocking convention: `vi.mock("@/lib/prisma")` with a hand-written object, mock `@/auth` / `@/lib/authz`, `vi.hoisted()` for `HttpError` used inside mock factories.
