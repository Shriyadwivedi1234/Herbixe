# Progress Tracker

Update this file after every meaningful implementation change.
Read top to bottom: status → watch-outs → what to do next (in order) →
decisions needed → what's done → reference.

_Last updated: 2026-12-15 (session 2: unit 2 on branch `fix/orders-route`)._

---

## 1. Status at a glance

| | |
|---|---|
| Phase | **Hardening** (security fixes on the live store) |
| Live site | https://y-herbixe.vercel.app (Vercel, deploys from GitHub `main`) |
| Repo | github.com/Shriyadwivedi1234/Herbixe, branch `main` |
| Last deploy | GitHub PR #1 `audit/security-fixes`, merged 2026-12-15 |
| Database | Supabase project `aezooajzcetycvzshfoe` (Singapore), the only DB, i.e. production |
| Server region | Vercel functions in Singapore (`sin1`), next to the DB |
| Security units done | 1 (server pricing), 3 (welcome route), 6 (signature check); 2 (orders route) built, **live only after the PR is merged** |
| Security units left | 4 (payment webhook) |
| Local git | Branch `fix/orders-route` (unit 2), to push and open as a PR |

---

## 2. ⚠️ Watch out (read before doing anything)

1. **Customer order data stays exposed until unit 2 is merged.**
   On live, `GET /api/orders?email=<anyone>` still returns that person's
   orders (name, phone, address) with no login, and `POST /api/orders`
   inserts orders without auth. The fix is on branch `fix/orders-route`
   (section 5). After merging, check that the live call returns 401.
2. **`.env.local` uses LIVE Razorpay keys** (`rzp_live_…`). Checkout on
   localhost charges real cards. The owner knows this and has already
   tested checkout, including one real payment (2026-12-15). Refund test
   payments in the Razorpay dashboard. For repeated local testing,
   `rzp_test_…` keys in `.env.local` avoid real charges.
3. **Auth emails may not reach real customers.** Supabase's built-in email
   sender only delivers to the Supabase team's own addresses, a few per
   hour. Sign-up confirmation and password-reset emails worked for the
   owner's Gmail, which doesn't prove they work for customers. → Unit 7
   (custom SMTP via Resend).
4. **Payment status depends on the customer's browser.** An order is
   marked `paid` only when the browser calls `/api/razorpay/verify` after
   paying. If the tab closes, the order stays `pending` although Razorpay
   took the money. Check Razorpay's dashboard against `orders` until
   unit 4 is done.
5. **Test accounts live in the production DB**: `test-customer@herbixe.test`
   and `test-admin@herbixe.test` (admin role). Passwords only in
   `.env.local`. Remove before real launch:
   `npm run test-users -- --delete`.
6. **No captcha** (decided 2026-12-15). Only Supabase's built-in rate
   limits protect sign-up, login and password reset from bots. Code is
   ready if needed again (see section 7).
7. **All product data is demo data** (names, descriptions, ratings,
   review counts, stock). Replace with real data in Supabase before launch.
8. **Red ✗ on GitHub commits ("Supabase Preview")** comes from the
   Supabase GitHub integration, not Vercel. On the PR #1 merge it failed
   to connect to the DB (IPv6 timeout on Supabase's side); nothing was
   applied and the deploy was fine. The repo has no `supabase/` folder and
   no Supabase branches exist, so it has nothing to do. **Recommended:**
   switch it off (Supabase → Project Settings → Integrations → GitHub:
   disconnect, or turn off "Deploy to production" and automatic
   branching). Otherwise a future `supabase/migrations` folder would
   auto-apply to the live DB on merge, bypassing the manual-migration rule.
9. **Never edit a copy of the project outside git.** That is what caused
   the unrelated-histories problem this session. Always: `git pull` on
   `main` → new branch → work → push → PR → merge.

---

## 3. Roadmap, in order (urgent → required → improvements)

Do these top to bottom. Each unit is one branch + one PR. Unit numbers
are kept stable (1, 3 and 6 are done; see section 5).

### P0: Urgent (live and exploitable)

**Unit 2. Lock down `app/api/orders/route.ts`**: built, waiting for
merge (see section 5). After the Vercel deploy, check live:
- `curl -s -o /dev/null -w "%{http_code}" "https://y-herbixe.vercel.app/api/orders?email=x@y.com"`
  prints `401`.
- Signed in with the owner's account, `/track-order` and `/account`
  both list the owner's orders.

### P1: Required (correct payments, reliable data, working emails)

**Unit 4. Razorpay webhook + idempotent payment handling**
- New route for `payment.captured` (and `payment.failed`), signature
  checked on the raw body with a new `RAZORPAY_WEBHOOK_SECRET`
  (Vercel + `.env.local`), configured in the Razorpay dashboard.
- Mark the order `paid` only once; the order-confirmation email goes
  out only on that transition. Today `/api/razorpay/verify` resends the
  email every time it's called with a valid signature.
- Decrement `products.stock` atomically on payment
  (`update … set stock = stock - qty where stock >= qty`).
- Keep `/api/razorpay/verify` for the instant redirect, but make it
  idempotent too.

**Unit 7. Custom SMTP for auth emails (mostly dashboard work)**
- Resend → SMTP credentials; Supabase → Authentication → Emails → SMTP
  settings (`smtp.resend.com`, port 465, user `resend`, verified sender).
- Optionally brand the email templates (confirm sign-up, reset password).
- Check: sign up with a non-team email address, receive and confirm.

**Unit 5. Schema clean-up: `customers` vs `profiles`, `schema.sql` drift**
- Decide: keep `profiles` (role, written by the `handle_new_user`
  trigger) + `customers` (name, phone) or merge them (section 4).
- Make `database/schema.sql` match the live DB: add `profiles`,
  `handle_new_user()` + trigger; `low_stock_threshold` exists only in
  `schema.sql`; `customers.role` exists only in `schema.sql`.
- Fix product ratings: `refresh_product_rating()` runs as the reviewer,
  and RLS blocks the `products` update, so ratings never change; on
  DELETE `new` is null. Make it `security definer` with a fixed
  `search_path`, and use `coalesce(new.product_id, old.product_id)`.
- `orders.user_id` and `reviews.user_id` FKs don't cascade (blocks
  deleting a user who has orders). Decide: keep (recommended for order
  history, use `on delete set null`) or cascade.
- Everything as a dated migration in `database/migrations/`, run by the
  user in the SQL editor.

### P2: Hardening and clean-up (small, do when touching the area)

- **Escape HTML in all emails.** `lib/email.ts` order confirmation,
  shipping and delivery emails put customer name and address into HTML
  unescaped. `escapeHtml` already exists in that file.
- **`/api/shiprocket/track`** has no auth and returns 500 on bad input;
  validate the AWB and return 400/404. Low risk (tracking data only).
- **Use `getRequestUser` everywhere.** `api/account` and
  `api/account/addresses` still inline the Bearer check.
- **Build-log noise.** Add `export const dynamic = 'force-dynamic'` to
  API routes that read headers or search params (`admin/*`,
  `shiprocket/track`) so `next build` stops printing "Dynamic server
  usage" errors. Harmless today.
- **Duplicate `CartItem` type** in `types/index.ts` and
  `store/cartStore.ts`. Keep one.
- **Soft 404.** Unknown product URLs show "Not Found" with HTTP 200,
  because `app/loading.tsx` streams first. Minor SEO issue.
- **Password strength** (free plan has no leaked-password check): set
  minimum length 10–12 + letters and digits in Supabase → Auth → Password
  settings, or check passwords against the free Pwned Passwords API in
  sign-up.
- **Error/success colours** aren't in the design tokens (`ui-context.md`).

### P3: Improvements (after P0–P2)

- **Front-end performance** (user reports slow loading). Pages are served
  in ~15 ms (home) and ~100–135 ms (data pages) since the region fix, so
  the remaining slowness is in the browser: Three.js hero, custom cursor,
  ~307 kB first-load JS, web fonts. Turn off the 3D hero and cursor on
  mobile and with `prefers-reduced-motion`, lazy-load below-the-fold
  sections, check fonts with `next/font`, measure with Lighthouse.
- **Real product photos** (`images: []`, emoji icons today) and real
  product data in Supabase.
- **Guest checkout** (checkout requires login today).
- **SEO**: `app/sitemap.ts`, `app/robots.ts`, OG images, Product JSON-LD.
- **Move to Mumbai** (optional, ~30–50 ms more for Indian users): new
  Supabase project in `ap-south-1`, dump/restore roles, schema, data and
  auth users, redo dashboard settings (URL config, SMTP, templates), swap
  keys in `.env.local`, Vercel and `.mcp.json`, set the Vercel region to
  `bom1`. Users must log in again. Plan a quiet time; keep the old project
  a week.
- **`INTERVIEW_ANALYSIS.md`** is personal notes and partly outdated after
  the audit. Update it or move it out of the repo.

---

## 4. Decisions needed from the owner

1. ~~Track-order~~ **Decided 2026-12-15: signed-in customers only.**
2. **`customers` vs `profiles` (unit 5):** keep both or merge into one?
3. ~~`/api/orders` POST~~ **Deleted in unit 2** (no caller; a raw insert
   would bypass server pricing). Restore from git if an admin "manual
   order" feature is ever wanted, built with validation and server
   pricing.
4. **`/api/products`:** no page uses it any more (pages read the DB
   directly). Keep it as a public read-only API, or delete it?
5. **User deletion vs order history (unit 5):** when a user is deleted,
   keep their orders (`user_id` set to null) or delete them?

---

## 5. Completed

### Session 2: 2026-12-15 (unit 2)

- **Unit 2, orders route** (branch `fix/orders-route`, not merged yet).
  - `GET /api/orders` requires a signed-in user (`getRequestUser`, 401
    otherwise), returns only `orders.user_id = user.id`, and selects only
    tracking fields (id, status, total, items, dates, Shiprocket ids).
    No customer snapshot (name, phone, address) and no payment ids. The
    `?email=` lookup is gone.
  - `POST /api/orders` deleted (returns 405). Orders are created only by
    `/api/razorpay/create`.
  - `/track-order` sends logged-out visitors to login (returns there
    afterwards), then lists the user's orders automatically; no email
    form. Removed `any` types on the page.
  - Checked locally against a production build (`next start`): no token
    → 401, bad token → 401, POST → 405, test customer → 200 with only
    their own orders (0) and no customer fields. `npm run build` passes.

### Session 1: 2026-12-15 (security audit, first fixes, deploy)

**Setup and discovery**
- Chose the Next.js project as the only codebase (Vite version retired).
  Wrote `CLAUDE.md` and the `context/` docs.
- Connected the Supabase MCP server (**read-only**) and audited the live
  DB: 6 tables, all with RLS; policies reviewed; security advisor run.
- Found the live source on GitHub (`main`, with 23 Sep fixes: forgot/reset
  password, `useRequireAuth` / `useRequireAdmin` split, account sign-out).
  The local folder had no shared git history with it, so the audit work
  was replayed onto `origin/main`, merged as PR #1, and the old local
  branches were deleted. Local `main` now tracks GitHub.

**Database (migrations in `database/migrations/`, all run on live)**
- `2026-12-15_harden_functions.sql`: `handle_new_user()` no longer
  callable through the public API; fixed `search_path` on the three
  trigger functions. Security advisor: only "leaked password protection"
  left (Pro plan only, not available on free).
- `2026-12-15_backfill_customers.sql`: every user has a `customers` row.
- `2026-12-15_add_body_products.sql`: 4 body products added (10 active),
  category check widened.

**Security units**
- **Unit 1, server-side pricing.** `/api/razorpay/create` accepts only
  `{ slug, qty }` per item, validates the cart (`lib/pricing.ts`: whole
  qty 1–10, max 20 lines), reads prices and stock from the DB, rejects
  unknown/inactive items and qty above stock, and computes totals with
  the shared `orderTotals()`. No payment form if the order can't be
  saved. Verified live: a client-priced cart is rejected (400).
- **Unit 3, welcome route.** `/api/signup/welcome` needs the user's token
  and a confirmed email, takes id/email/name from the token, creates the
  `customers` row once and sends the welcome email once (name
  HTML-escaped). Called on first sign-in. Replaced GitHub's version, which
  reset `profiles.role` to `customer` (demoted admins). Verified live:
  401 without a token.
- **Unit 6, Razorpay signature check** uses `crypto.timingSafeEqual`.

**Products**
- **The DB is the single source of truth** for products and prices.
  `lib/catalog.ts` feeds the home page, `/products`, product pages, the
  hair quiz and `/api/products` (refresh every 5 minutes).
  `lib/products.ts` deleted. DB slugs kept (`sandalwood-night-oil`,
  `complete-ritual-kit`).

**Auth**
- Password reset (built on GitHub's pages): `/reset-password` works only
  from a reset-email link, explains expired/used links, signs out other
  devices after the change, and goes to `/account`. Forgot-password
  wording no longer reveals whether an account exists. Verified end to
  end on live with the owner's email.
- hCaptcha support added, then **turned off** by decision (code dormant).
- Test accounts: `npm run test-users` (see section 7).

**Infrastructure and settings**
- Supabase Auth URL configuration: Site URL `https://y-herbixe.vercel.app/`;
  redirect URLs: live `/reset-password` and `http://localhost:3000/**`.
- Vercel function region moved from Washington (`iad1`) to Singapore
  (`sin1`): data pages ~260 ms → ~100–135 ms (measured from India).
- Removed unused files: `components/sections/ProcessSection.tsx`,
  `components/sections/TestimonialsSection.tsx` (re-exports nothing
  used), `app/api/signup/route.ts` (no caller, broken),
  `database/inspect.sql`.

---

## 6. Architecture decisions

- 2026-12-15: **Order tracking is for signed-in customers only.** No
  guest lookup by email or order number. Revisit if guest checkout
  (P3) is built.
- 2026-12-15: **Vercel functions run in Singapore (`sin1`)**, next to the
  Supabase project, set in the Vercel dashboard (no `vercel.json`). A
  Mumbai move needs a new Supabase project (no in-place region change).
- 2026-12-15: **No captcha for now.** Supabase captcha protection off,
  `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` unset locally and on Vercel; the
  hCaptcha code stays dormant.
- 2026-12-15: **DB is the source of truth for products and prices.** The
  browser sends only slug + qty; the server prices every order.
- 2026-12-15: **Live DB changes go in dated files under
  `database/migrations/`**, run by the owner in the Supabase SQL editor;
  `database/schema.sql` is updated in the same change. The Supabase MCP
  connection stays read-only, so no tool writes to production.
- 2026-12-15: **Git flow:** GitHub `main` = what's live. Work on a branch,
  open a PR, merge (Vercel deploys on merge).
- 2026-12-15: The Next.js project is the only codebase. It is the one
  deployed and has the full commerce, admin and fulfilment flow.
- Prices are whole rupees in the DB, converted to paise only for
  Razorpay. (Existing convention.)
- Orders store `customer` and `items` as jsonb snapshots, so history
  stays correct when products or profiles change. (Existing convention.)

---

## 7. Reference

**Live configuration (set 2026-12-15)**
- Supabase: Site URL `https://y-herbixe.vercel.app/`; redirect URLs
  `https://y-herbixe.vercel.app/reset-password`, `http://localhost:3000/**`;
  captcha protection off; email confirmation on; free plan.
- Vercel: function region Singapore (`sin1`); deploys from GitHub `main`.

**Test accounts**
- `npm run test-users` creates or resets `test-customer@herbixe.test`
  (customer) and `test-admin@herbixe.test` (admin) with passwords from
  `.env.local` (`TEST_CUSTOMER_PASSWORD`, `TEST_ADMIN_PASSWORD`).
  `npm run test-users -- --delete` removes them (fails if they have
  orders or reviews). `.test` addresses can't receive email.

**Re-enabling captcha (if needed)**
1. Set `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` in `.env.local` and Vercel, deploy.
2. Only then enable captcha in Supabase → Authentication → Attack
   Protection, with the hCaptcha secret. Doing 2 before 1 breaks all
   logins.

**Environment variables** (values in `.env.local` / Vercel; never print
them): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
`RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `SHIPROCKET_EMAIL`,
`SHIPROCKET_PASSWORD`, `NEXT_PUBLIC_APP_URL`,
`NEXT_PUBLIC_HCAPTCHA_SITE_KEY` (unset), `TEST_*` (local only).
Unit 4 adds `RAZORPAY_WEBHOOK_SECRET`.

**Live DB snapshot (2026-12-15)**
- Tables in `public`: `products` (10 active), `customers`, `addresses`,
  `orders` (5), `reviews`, `profiles` (roles: 1 admin + test admin,
  customers). All have RLS.
- Policies: users access only their own `customers`/`addresses` rows and
  read only their own orders; only the service role writes orders; active
  products and all reviews are public; users read only their own
  `profiles` row (can't change their role).
- Note: `.env.local` holds a `# comment` after a key on the same line.
  Next.js ignores it, but simple parsers don't; scripts use
  `util.parseEnv`.

**Starting the next session**
1. If unit 2 isn't merged yet: push `fix/orders-route`, open the PR,
   merge, then run the live checks under unit 2 in section 3.
2. `git switch main && git pull`, then `git switch -c fix/razorpay-webhook`
   for unit 4.
