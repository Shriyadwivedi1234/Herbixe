# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

- Hardening. The site is live on Vercel and has security issues that can
  be exploited. No code changes made yet.

## Current Goal

- Fix the three live security issues (units 1–3 below), then make payment
  status reliable and the schema consistent.

## Completed

- 2026-12-15: Chose this Next.js project as the codebase going forward.
  The Vite/React version is retired.
- 2026-12-15: Created the `context/` docs and the root `CLAUDE.md`.

## In Progress

- None yet.

## Next Up

Security first (live and exploitable):

1. **Server-side pricing in `app/api/razorpay/create/route.ts`.** The
   total is currently calculated from client-sent `i.product.price`, so
   someone can pay ₹1. Look up prices on the server by product (DB, then
   `lib/products.ts`), ignore client prices, and check that qty is a
   positive integer within limits.
2. **Lock down `app/api/orders/route.ts`.** `GET ?email=` needs no auth,
   uses the service role and leaks anyone's orders (name, phone,
   address). `POST` inserts any order without auth. GET should require a
   logged-in user and return only their orders. POST should be admin-only
   (`getAdminUserId`) or removed.
3. **Lock down `app/api/signup/welcome/route.ts`.** No auth means anyone
   can trigger welcome-email spam, and its upsert of `role:'customer'`
   can demote an admin. It also uses `listUsers()`, which only returns the
   first page. Require the caller's Bearer token, use that user's id, and
   never overwrite an existing role.

Then:

4. Razorpay webhook (`payment.captured`) that marks orders `paid` and is
   idempotent.
5. Fix schema drift between `customers` and `profiles`. Pick one table and
   make `schema.sql`, RLS, `requireAdmin.ts`, `requireAuth.ts` and the
   routes match the live DB.
6. `verifySignature` in `lib/razorpay.ts`: use `crypto.timingSafeEqual`.

Later improvements:

- Real product photos (currently `images: []`, emoji only)
- One source of truth for products (`lib/products.ts` vs DB)
- Guest checkout (checkout currently forces login)
- SEO: `app/sitemap.ts`, `app/robots.ts`, OG images, Product JSON-LD
- Performance: turn off the Three.js hero and custom cursor on mobile and
  with `prefers-reduced-motion`
- `/api/shiprocket/track` has no auth (low risk)

## Open Questions

- **Track-order page depends on the insecure route.** `app/track-order/page.tsx`
  calls `GET /api/orders?email=` without logging in. Once unit 2 is done,
  how should order tracking work? Options: logged-in only, or order id +
  email (or phone) together.
- **Product id mismatch for unit 1.** Cart items come from
  `lib/products.ts` (ids `'1'`, `'2'`…), while DB products use UUIDs.
  Should the server price lookup use `slug`, which both sources share?
  Which source is authoritative for price?
- **`useRequireAuth` redirects non-admins to `/`.** Checkout and account
  pages use it too. Can regular customers currently reach checkout on the
  live site? It may need splitting into `useRequireAuth` and
  `useRequireAdmin`.
- **Which table is live: `customers` or `profiles`?** Check in the
  Supabase dashboard before unit 5.
- **Is `/api/signup` used?** No frontend caller was found (signup goes
  through `supabase.auth.signUp` + `/api/signup/welcome`). Remove it or
  keep it?
- **Is `/api/products` used?** No frontend caller was found.
- **Error/success colors** aren't defined in the design tokens.
- **No git repository.** The project folder isn't a git repo, so changes
  can't be diffed or rolled back with git. Initialise git (without
  committing `.env.local`) before making code changes?

## Architecture Decisions

- 2026-12-15: The Next.js project is the only codebase going forward. Why:
  it is the one deployed and has the full commerce, admin and fulfilment
  flow.
- Prices are whole rupees in the DB and converted to paise only for
  Razorpay. (Existing convention.)
- Orders store `customer` and `items` as jsonb snapshots so history stays
  correct when products or profiles change. (Existing convention.)

## Session Notes

- 2026-12-15: Read through the codebase and wrote the context docs. No
  application code changed. The next session starts with unit 1, after
  answering the product-id and git open questions.
- Env vars needed (values in `.env.local`, never print them):
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SHIPROCKET_EMAIL`,
  `SHIPROCKET_PASSWORD`, `NEXT_PUBLIC_APP_URL`. A webhook secret will be
  added in unit 4.
