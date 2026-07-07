---
name: add-output-type
description: Add a new document output type to PM Copilot (e.g. a new doc kind like "OKR draft"). Use whenever a task involves adding, renaming, or gating a generation output type — the enum, template registry, and plan gating must change together.
---

Add a new output type by touching these files **in this order**:

1. **`prisma/schema.prisma`** — add the value to the `OutputType` enum. Then run `npm run db:migrate` (creates the migration and regenerates the client into `src/generated/prisma`).
2. **`src/lib/templates/index.ts`** — add a `TEMPLATES` entry for the new enum value. The `Record<OutputType, TemplateDef>` is exhaustive, so TypeScript fails to compile until this is done. Follow the existing entries' structure (label, description, system-prompt section). Shared `BEHAVIOR_RULES` and `TONE_MODIFIERS` are appended automatically — don't duplicate them in the template.
3. **`src/lib/plans.ts`** — decide the gating: add the type to `FREE_OUTPUT_TYPES` only if it should be available on the Free plan; otherwise it's automatically Pro+. Check `canUseOutputType` still behaves as intended.
4. **UI** — verify the generate page picks up the new type (it should render from the templates registry; if any list is hand-maintained, update it).
5. **Tests** — extend `tests/plans.test.ts` for the gating decision, and add a template sanity check if the new template has custom logic.

Verify: `npm test` passes and `npx tsc --noEmit` is clean. Titles are derived from the first `# ` heading of the generated markdown (`extractTitle`), so the template's prompt must instruct the model to start with an H1.
