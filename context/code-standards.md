# Code Standards

## General

- Keep modules small and single-purpose. Shared server logic goes in
  `lib/`, not copied between routes. For example, the Bearer-token check
  is `getRequestUser()` in `lib/getRequestUser.ts`; routes that still
  inline it should switch to it when touched.
- Fix root causes instead of adding workarounds.
- Don't mix unrelated concerns in one route or component.
- Remove debug `console.log`s that print user or profile data (for
  example in `lib/requireAuth.ts`).

## TypeScript

- Strict mode is on (`tsconfig.json`) and must stay on.
- Avoid `any`. Use the types in `types/index.ts` or narrow local
  interfaces. Existing `any` in API routes should be tightened when the
  code is touched.
- Treat all request bodies, query params and webhook payloads as
  `unknown` and validate them before use.
- Use the `@/*` path alias for imports.

## Next.js

- App Router only (`app/`).
- Add `'use client'` only where browser interactivity, hooks or Zustand
  need it.
- Route handlers do one job each and return `NextResponse.json`.
- Product data comes from the DB through `lib/catalog.ts` in server
  components only. Pages that use it set `export const revalidate = 300`
  and pass products to client components as props. Product detail pages
  are pre-built through `[slug]/page.tsx` (`generateStaticParams`), with a
  client component (`ProductDetailClient.tsx`).

## Styling

- Use the Tailwind tokens from `tailwind.config.ts` (`gold`, `dark`,
  `cream`, `mist`, `moss`…) and opacity modifiers. Don't hardcode hex
  values in components.
- Reuse the component classes in `app/globals.css` (`btn-gold`, `panel`,
  `form-input`…) before writing new ones.
- Follow the radius rules in `ui-context.md`: square for controls and
  panels, `rounded-2xl` for product tiles, `rounded-full` for badges.

## API Routes

- Parse and validate input before any logic runs. Return 400 for bad
  input.
- Authenticate with the Supabase Bearer token before using
  `supabaseAdmin()`. Return 401 when not signed in and 403 when signed in
  without permission (`unauthorizedResponse()`).
- Admin routes call `getAdminUserId(req)` first.
- Never trust client-sent prices, totals, roles or user ids. Look them up
  on the server.
- Use the response shape `{ data }` on success and `{ error }` on failure,
  with the right HTTP status.
- Compare secrets and signatures with `crypto.timingSafeEqual`, not `===`.
- Webhook handlers verify the provider signature on the raw body and are
  idempotent.

## Data and Storage

- Money is stored as whole rupees (integer) in the DB and converted with
  `toPaise()` only when calling Razorpay.
- Orders store `customer` and `items` as jsonb snapshots taken at order
  time.
- Every schema change goes into `database/schema.sql` in the same change.
- User-specific data is read through the user's id from a verified token,
  never through an email or id sent by the client.

## File Organization

- `app/` — pages and layouts; `app/api/` for route handlers
- `components/` — `layout/`, `sections/`, `three/`, `ui/`, `providers/`
- `lib/` — server and shared helpers and integrations (Supabase,
  Razorpay, Resend, Shiprocket, auth helpers, product data)
- `store/` — Zustand stores
- `types/` — shared TypeScript types
- `database/` — SQL schema and seed
- `context/` — project context docs (this folder)
