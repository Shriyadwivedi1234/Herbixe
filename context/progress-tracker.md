# Progress Tracker

Update this file after every meaningful implementation change.

## Current Phase

- Hardening. Units 1, 3 and 6, DB-backed product pages and the password
  reset fixes are live (GitHub PR #1, deployed 2026-12-15). Remaining
  security work: unit 2 (orders route) and unit 4 (Razorpay webhook).

## Current Goal

- Fix the three live security issues (units 1–3 below), then make payment
  status reliable and the schema consistent.

## Completed

- 2026-12-15: Chose this Next.js project as the codebase going forward.
  The Vite/React version is retired.
- 2026-12-15: Created the `context/` docs and the root `CLAUDE.md`.
- 2026-12-15: Connected the Supabase MCP server (read-only, project
  `aezooajzcetycvzshfoe`) and checked the live DB: tables, RLS policies,
  security advisors. Findings are under Session Notes.
- 2026-12-15: Wrote `database/migrations/2026-12-15_harden_functions.sql`
  (revokes public API access to `handle_new_user()`, sets a fixed
  `search_path` on the three trigger functions) and updated the matching
  functions in `database/schema.sql`.
- 2026-12-15: The user ran the function-hardening migration on the live DB.
  Verified with the Supabase MCP: all three functions have
  `search_path=""`, `anon`/`authenticated` can no longer execute
  `handle_new_user()`, all four triggers are still enabled, and the
  security advisor shows only the leaked-password warning.
- 2026-12-15: **Unit 3 done (code):** `/api/signup/welcome` now requires
  the signed-in user's Bearer token and a confirmed email, and takes the
  id, email and name from the verified token instead of the request body.
  It creates the `customers` row only if missing, and sends the welcome
  email only when it created the row. `AuthProvider` calls it on
  `SIGNED_IN` instead of right after `signUp`. The name is HTML-escaped in
  the welcome email. New shared helper `lib/getRequestUser.ts`;
  `requireAdmin.ts` uses it. Backfill migration written (not yet run).
  Finding: the old route upserted `role` into `customers`, which has no
  `role` column, so every insert failed (4 of 5 users had no row) and the
  "can demote an admin" risk didn't apply to the live DB.
- 2026-12-15: **Unit 6 done:** `verifySignature` in `lib/razorpay.ts` uses
  `crypto.timingSafeEqual` and rejects anything that isn't 64 hex
  characters. Checked against valid, tampered, wrong-order, short, empty
  and non-hex signatures.
- 2026-12-15: **Decision:** the DB `products` table is the single source of
  truth for products and prices. The DB slugs win (`sandalwood-night-oil`,
  `complete-ritual-kit`). The 4 body products are added to the DB (all
  product data is demo data). Migration
  `2026-12-15_add_body_products.sql` written (also widens the live
  category check, which only allowed hair categories). Not yet run.
- 2026-12-15: **Unit 1 done (code):** `/api/razorpay/create` takes only
  `{ items: [{ slug, qty }], customer }`, validates them
  (`lib/pricing.ts`: integer qty 1–10 per product, max 20 lines,
  duplicates merged), looks up active products and prices in the DB,
  rejects unknown/inactive slugs (returns `unavailable`) and qty above
  stock, and computes totals with the shared `orderTotals()`. Order items
  now snapshot `product_id` (DB uuid), `slug`, name, price and qty. If the
  order insert fails it now returns 500 instead of opening payment for an
  order that wasn't saved. `customer` is reduced to the 8 checkout fields.
  Checkout sends slug + qty and uses `orderTotals()` for display. Bridge:
  `lib/products.ts` and the hair quiz use the DB slugs until the pages
  read from the DB.
- 2026-12-15: Verified on the live DB: the user ran
  `2026-12-15_add_body_products.sql` (10 active products, category check
  widened) and `2026-12-15_backfill_customers.sql` (every auth user has a
  `customers` row).
- 2026-12-15: **Product pages read from the DB.** New `lib/catalog.ts`
  (server only, anon key; RLS allows reading active products) and
  `lib/categories.ts` (`CATEGORY_LABELS`). The home page, `/products`,
  `/products/[slug]` (built for every active product at build time, new
  ones on first visit), the hair quiz (split into a server `page.tsx` and
  `HairQuizClient.tsx`) and `/api/products` all read from the DB and
  refresh at most every 5 minutes (`revalidate = 300`). The featured
  block's price and size now come from the DB. `/api/products` no longer
  has the static fallback or the `?active=false` option (it exposed
  inactive products via the service role). `lib/products.ts` deleted.
  Checked with `next build` (10 product pages from the DB) and
  `next start` (pages and `/api/products` return DB data).
- 2026-12-15: **Test accounts.** `npm run test-users` (`scripts/test-users.mjs`)
  creates or resets `test-customer@herbixe.test` (role customer) and
  `test-admin@herbixe.test` (role admin) on the project in `.env.local`
  (currently the live one), with confirmed emails and `customers` rows (so
  no welcome email). Passwords are generated into `.env.local` only
  (git-ignored) and never printed; `.env.example` has empty placeholders.
  `npm run test-users -- --delete` removes them (fails if they have orders
  or reviews, which don't cascade). Both accounts verified in the DB.
  A scripted password login was rejected with "no captcha_token", which
  confirms hCaptcha is enforced by Supabase Auth.
- 2026-12-15: **Found the live source and rebased onto it.** Production
  code is on GitHub (`origin` = github.com/Shriyadwivedi1234/Herbixe,
  `main`). It is the audit baseline plus 23 Sep fixes: forgot/reset
  password pages, `useRequireAuth` split into `useRequireAuth` (any
  signed-in user) and `useRequireAdmin` (admin/staff), account sign-out,
  and `INTERVIEW_ANALYSIS.md`. The two histories had nothing in common, so
  the audit work was replayed onto `origin/main` as branch
  `audit/security-fixes` (old branch `fix/audit-security` kept as a
  backup). GitHub's `api/signup/welcome` upserted `role: 'customer'` into
  `profiles`, which demotes an admin who calls it; this branch's rewritten
  route replaces it. `api/signup` (unused) now inserts a `name` column
  into `profiles`, which has none.
- 2026-12-15: **Deployed.** GitHub PR #1 (`audit/security-fixes`) merged
  into `main` and deployed to `y-herbixe.vercel.app`. Verified live:
  product pages come from the DB, `/api/signup/welcome` without a token
  returns 401, `/api/razorpay/create` rejects a client-priced cart (400),
  password reset works end to end with the user's own email. Supabase
  captcha protection turned off. Local branches cleaned up; local `main`
  tracks `origin/main`.
- 2026-12-15: **Password reset hardened** (on top of GitHub's pages):
  forgot-password sends an hCaptcha token (Supabase requires one, so the
  live page fails without it) and no longer says whether the account
  exists; `/reset-password` only accepts sessions that came from a reset
  link (`passwordRecovery` in `AuthProvider`, from the `PASSWORD_RECOVERY`
  event), explains expired/used links from the URL hash, and after the
  update signs out other devices and goes to `/account`. A
  `PASSWORD_RECOVERY` event on any page redirects to `/reset-password`.
  Checked with the admin `generateLink` API: Supabase redirects to
  `http://localhost:3000/reset-password` with `type=recovery`; the
  recovery session can update the password and sign out other sessions;
  a reused link returns `otp_expired`.
- 2026-12-15: Added hCaptcha to sign in and sign up
  (`components/ui/HCaptcha.tsx`, no npm dependency). The token goes to
  Supabase Auth as `captchaToken`, and Supabase checks it. The widget only
  shows when `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` is set. **To switch it on
  (user):** (1) add `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` to `.env.local` and
  Vercel, then deploy; (2) only after that deploy, enable CAPTCHA
  protection in Supabase (Authentication → Attack Protection → hCaptcha)
  and paste in the hCaptcha secret. Doing (2) first breaks every sign in
  and sign up.

## In Progress

- None.

## Next Up

Security first (live and exploitable):

1. ~~**Server-side pricing in `app/api/razorpay/create/route.ts`.**~~
   Done (code) 2026-12-15; see Completed and In Progress.
2. **Lock down `app/api/orders/route.ts`.** `GET ?email=` needs no auth,
   uses the service role and leaks anyone's orders (name, phone,
   address). `POST` inserts any order without auth. GET should require a
   logged-in user and return only their orders. POST should be admin-only
   (`getAdminUserId`) or removed.
3. ~~**Lock down `app/api/signup/welcome/route.ts`.**~~ Done 2026-12-15. No auth means anyone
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
6. ~~`verifySignature` in `lib/razorpay.ts`: use `crypto.timingSafeEqual`.~~
   Done 2026-12-15.

Later improvements:

- Real product photos (currently `images: []`, emoji only)
- Unknown product URLs show the Not Found page but with HTTP 200 (a
  "soft 404"), because `app/loading.tsx` starts streaming before
  `notFound()`. Minor SEO issue; existed before the DB switch.
- Guest checkout (checkout currently forces login)
- SEO: `app/sitemap.ts`, `app/robots.ts`, OG images, Product JSON-LD
- Performance (user reports slow loading): the home page is served from
  cache in ~15 ms, so the slowness is in the browser (Three.js hero,
  ~307 kB first-load JS, fonts). Turn off the Three.js hero and custom cursor on mobile and
  with `prefers-reduced-motion`
- `/api/shiprocket/track` has no auth (low risk)
- Other emails in `lib/email.ts` (order confirmation, shipping, delivery)
  put customer name and address into HTML without escaping. Use the new
  `escapeHtml` there too.
- **Leaked-password protection isn't available** (2026-12-15): Supabase
  offers it only on Pro plans and up, and the project is on the free plan.
  Options: set a stronger minimum password length/character rules in the
  dashboard (free), check passwords against the free Pwned Passwords range
  API in our own sign-up code, or upgrade to Pro later.
- **Product ratings may never update.** `refresh_product_rating()` runs as
  the review author (not `security definer`), and `products` has no UPDATE
  policy for users, so a customer's review probably updates 0 product
  rows. On DELETE, `new` is null, so deleting a review doesn't refresh
  the rating either. Not changed yet; fix with the schema-drift work
  (unit 5).

## Open Questions

- ~~Is the production domain's `/reset-password` an allowed redirect URL?~~
  Resolved 2026-12-15: Supabase Site URL is `https://y-herbixe.vercel.app/`
  and the redirect allow-list has the live `/reset-password` and
  `http://localhost:3000/**`. Verified with `generateLink`: reset links
  land on `/reset-password` for both live and localhost.
- **Track-order page depends on the insecure route.** `app/track-order/page.tsx`
  calls `GET /api/orders?email=` without logging in. Once unit 2 is done,
  how should order tracking work? Options: logged-in only, or order id +
  email (or phone) together.
- ~~`useRequireAuth` redirects non-admins to `/`.~~ Resolved on GitHub `main` (23 Sep): admin pages use `useRequireAdmin`; `useRequireAuth` only requires sign-in.
- **Which table is live: `customers` or `profiles`?** Partly answered
  (2026-12-15, live DB): both exist. `profiles` holds `role`, is filled by
  the `handle_new_user()` trigger on `auth.users` at sign-up, and is what
  `requireAdmin.ts` reads. `customers` has a "manage own row" policy. Still
  to decide in unit 5: keep both (profile details vs roles) or merge.
  `schema.sql` defines neither `profiles` nor `handle_new_user()` yet.
- **Is `/api/signup` used?** No frontend caller was found (signup goes
  through `supabase.auth.signUp` + `/api/signup/welcome`). Remove it or
  keep it?
- **Is `/api/products` used?** No frontend caller was found.
- **Error/success colors** aren't defined in the design tokens.
- ~~No git repository.~~ Resolved: git is set up, with a baseline commit
  and work on branch `fix/audit-security`.

## Architecture Decisions

- 2026-12-15: **Vercel functions run in Singapore (`sin1`)**, next to the
  Supabase project (Singapore), set in the Vercel dashboard (no
  `vercel.json`). Before, functions ran in Washington (`iad1`), so every
  DB-backed request crossed the Pacific. Measured from India: dynamic
  pages ~260 ms before, ~100-135 ms after. Moving both to Mumbai
  (Supabase `ap-south-1` + Vercel `bom1`) is possible later but needs a
  new Supabase project and a data migration (Supabase can't change
  region in place).

- 2026-12-15: **No captcha for now.** The user turns off Supabase captcha
  protection and leaves `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` unset (local and
  Vercel). The hCaptcha code stays, dormant, so it can be re-enabled.
  Supabase's built-in auth rate limits remain the only bot protection.

- 2026-12-15: Changes to the live DB go in dated files under
  `database/migrations/`, which the user runs in the Supabase SQL Editor.
  `database/schema.sql` is updated in the same change. Why: the Supabase
  MCP connection is read-only on purpose, so no tool writes to production.

- 2026-12-15: The Next.js project is the only codebase going forward. Why:
  it is the one deployed and has the full commerce, admin and fulfilment
  flow.
- Prices are whole rupees in the DB and converted to paise only for
  Razorpay. (Existing convention.)
- Orders store `customer` and `items` as jsonb snapshots so history stays
  correct when products or profiles change. (Existing convention.)

## Session Notes

- 2026-12-15 (Supabase check, live DB via read-only MCP): six tables in
  `public` (`products`, `customers`, `addresses`, `orders`, `reviews`,
  `profiles`), all with RLS on. Policies: users can access only their own
  `customers`/`addresses` rows and read only their own orders; only the
  service role writes orders; active products and all reviews are public;
  users read only their own `profiles` row, so they can't change their own
  role. Advisor warnings: three functions without a fixed `search_path`;
  `handle_new_user()` executable by `anon`/`authenticated` (migration
  written); leaked-password protection off (dashboard setting).

- 2026-12-15: Read through the codebase and wrote the context docs. No
  application code changed. The next session starts with unit 1, after
  answering the product-id and git open questions.
- Env vars needed (values in `.env.local`, never print them):
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
  `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SHIPROCKET_EMAIL`,
  `SHIPROCKET_PASSWORD`, `NEXT_PUBLIC_APP_URL`,
  `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` (public; the hCaptcha secret lives only
  in the Supabase dashboard). A webhook secret will be
  added in unit 4.
