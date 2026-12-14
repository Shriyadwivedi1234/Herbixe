# AI Workflow Rules

## Approach

Herbixe is a live production store (Vercel + Supabase + real Razorpay
payments). Change it step by step, against the context files in this
folder. Security fixes to live routes come before features. Implement
against these specs and don't invent product behavior. When the code and
these docs disagree, flag it and resolve it in the docs before changing
behavior.

## Scoping Rules

- Work on one unit at a time, for example one security fix or one route.
- Prefer small changes that can be checked over large speculative ones.
- Don't combine unrelated system boundaries (for example payments and UI
  restyling) in one step.
- Show diffs for any change to payment, auth or order code before moving
  on.

## When to Split Work

Split an implementation step if it combines:

- Changes to API routes and visual or UI changes
- Several unrelated API routes (for example Razorpay create and signup
  welcome)
- A database schema change and application code that depends on it (the
  schema change and its migration go first)
- Behavior not clearly defined in the context files

If a change can't be checked end to end quickly, the scope is too broad.
Split it.

## Handling Missing Requirements

- Don't invent product behavior that isn't defined in the context files.
- If a requirement is ambiguous, resolve it in the relevant context file
  before implementing.
- If a requirement is missing, add it as an open question in
  `progress-tracker.md` before continuing.

## Protected Files

Don't modify these unless explicitly told to:

- `.env.local` and any secrets. Never print their values.
- `.vercel/`
- `database/schema.sql` seed data (the `products` insert values). Changes
  to schema structure are allowed only as part of the agreed schema-drift
  fix.
- `package-lock.json`, except as a result of an approved dependency change
- Third-party library internals (`node_modules/`)

## Keeping Docs in Sync

Update the relevant context file whenever implementation changes:

- System architecture or boundaries (`architecture.md`)
- Storage model or schema decisions (`architecture.md`,
  `database/schema.sql`)
- Code conventions or standards (`code-standards.md`)
- Feature scope (`project-overview.md`)
- Visual tokens or patterns (`ui-context.md`)

## Before Moving to the Next Unit

1. The current unit works end to end within its scope.
2. No invariant in `architecture.md` was broken.
3. `progress-tracker.md` lists the completed work.
4. `npm run build` passes.
