# Architecture Context

## Stack

| Layer      | Technology                                    | Role                                                        |
| ---------- | --------------------------------------------- | ----------------------------------------------------------- |
| Framework  | Next.js 14.2 (App Router) + TypeScript (strict) | Pages, layouts and API route handlers                       |
| UI         | Tailwind CSS 3 + custom classes in `app/globals.css` | Styling; brand tokens in `tailwind.config.ts`               |
| Motion/3D  | Framer Motion, Three.js, React Three Fiber + Drei | Section animations and the 3D hero (`components/three/HeroScene.tsx`) |
| State      | Zustand (persist middleware)                  | Client cart, saved in localStorage as `herbixe-cart`        |
| Auth       | Supabase Auth (email/password)                | Sessions on the client; Bearer tokens sent to API routes    |
| Database   | Supabase PostgreSQL + RLS                     | Products, orders, customers/profiles, addresses, reviews    |
| Payments   | Razorpay                                      | Order creation (server), checkout modal (client), HMAC verify |
| Email      | Resend                                        | Welcome, order confirmation, shipping, delivery emails      |
| Shipping   | Shiprocket API                                | Create shipments and track them                             |
| Hosting    | Vercel                                        | Frontend and serverless API routes                          |

## System Boundaries

- `app/` — routes. Pages are mostly client components. `app/admin/*` is
  the admin UI, guarded on the client by `useRequireAuth` in
  `app/admin/layout.tsx`.
- `app/api/` — every server-side mutation and every privileged read. The
  only place that may use `supabaseAdmin()` (service role), Razorpay
  secrets, Resend or Shiprocket credentials.
  - `api/razorpay/{create,verify}` — payment
  - `api/orders` — GET only, signed-in only: the user's own orders,
    tracking fields only (no address, phone or payment ids). Used by
    `/track-order`. There is no order-creating route outside
    `api/razorpay/create`.
  - `api/account`, `api/account/addresses` — customer data
  - `api/admin/{orders,orders/[id],stats}` — admin only, through
    `getAdminUserId`
  - `api/shiprocket/{create,track}` — fulfilment
  - `api/signup` — account bootstrap (unused, see progress tracker)
  - `api/signup/welcome` — signed-in only. Creates the user's `customers`
    row if missing and sends the welcome email only when it creates it.
    `AuthProvider` calls it on `SIGNED_IN` (email confirmation is on, so
    there is no session straight after `signUp`).
  - `api/products` — active products from the DB (via `lib/catalog.ts`)
- `lib/` — server and shared helpers: `supabase.ts` (browser client plus
  `supabaseAdmin()`), `razorpay.ts`, `email.ts`, `shiprocket.ts`,
  `getRequestUser.ts` (server: Bearer token → verified Supabase user),
  `requireAdmin.ts` (server admin check, built on `getRequestUser`),
  `requireAuth.ts` (client hook),
  `pricing.ts` (shared shipping/total rules and cart validation, used by
  checkout and `api/razorpay/create`), `catalog.ts` (server-only product
  reads from the DB), `categories.ts` (category labels).
- `components/` — UI: `layout/` (Navbar, Footer, site shell), `sections/`
  (landing page), `three/` (3D), `ui/` (cart drawer, product card,
  cursor), `providers/AuthProvider.tsx`.
- `store/` — Zustand cart store.
- `types/` — shared TypeScript types (Product, Order, CustomerInfo…).
- `database/schema.sql` — schema, RLS policies, triggers and seed. Meant
  to match the live Supabase DB, but it currently doesn't (see Known
  Drift).
- `database/migrations/` — dated SQL files for changes to the live DB.
  The user runs them in the Supabase SQL Editor; the MCP connection is
  read-only.

## Storage Model

- **Supabase Postgres**: `products` (prices in whole rupees), `orders`
  (status, totals, and `customer` and `items` as jsonb snapshots taken at
  order time), `customers` (id = auth uid, name, phone, role), `addresses`,
  `reviews` (a trigger updates the product rating).
- **Products: the DB is the source of truth** (decided 2026-12-15).
  Prices are read from `products` on the server at order time; the browser
  sends only slug + qty. Pages read products through `lib/catalog.ts`
  and refresh at most every 5 minutes, so price and content changes in
  Supabase go live without a deploy. There is no static catalogue.
- **Browser localStorage**: cart items, under `herbixe-cart`.
- **External**: payment records in Razorpay, shipments in Shiprocket.
- **Images**: none yet (`images: []`; products show emoji icons).
  `next.config.js` allows `*.supabase.co` images, so Supabase Storage is
  the expected place for them.

## Auth and Access Model

- Users sign in with Supabase Auth on the client (`AuthProvider`).
  hCaptcha support is built in but **off** (decided 2026-12-15): the
  widget in sign in, sign up and forgot password only appears when
  `NEXT_PUBLIC_HCAPTCHA_SITE_KEY` is set, and Supabase captcha protection
  is disabled. To turn it on: set the key in `.env.local` and Vercel,
  deploy, then enable captcha in Supabase (in that order). API
  routes authenticate with `getRequestUser(req)`, which reads
  `Authorization: Bearer <access token>` and calls `auth.getUser()` with
  the anon client.
- Roles live in a `role` column (`customer`, `admin`, `staff`, `support`).
  `getAdminUserId` allows `admin` and `staff`. The client hook
  `useRequireAuth` treats only `admin` as admin.
- Every order belongs to `orders.user_id`. A customer may only read their
  own orders, profile and addresses.
- The service-role client bypasses RLS. Every route that uses it must do
  its own auth and ownership checks first.

### Known Drift (to resolve)

- `lib/requireAdmin.ts` and `lib/requireAuth.ts` read from `profiles`.
  `api/account`, `api/signup`, `api/signup/welcome` and `checkout/page.tsx`
  use `customers`. `schema.sql` defines only `customers`, and its admin RLS
  policy refers to `customers`.
- `useRequireAuth` sends every non-admin to `/`, but checkout and account
  pages use it too. Check against the live site whether customers can
  reach checkout.

## Invariants

1. The client never decides money. Order amounts are calculated on the
   server from server-side prices. Client-sent prices are ignored.
2. Any route that uses `supabaseAdmin()` checks auth and ownership (or
   admin role) before it reads or writes user data.
3. An order becomes `paid` only after a verified Razorpay signature
   (client verify or webhook). Marking an order paid is idempotent.
4. Secrets (service-role key, Razorpay secret, Resend and Shiprocket
   credentials) are only used in `app/api/` or server-only `lib/` code and
   never reach the browser.
5. Signup and profile code never overwrites an existing user's `role`.
6. `orders.customer` and `orders.items` are snapshots taken at order time
   and are not rewritten from current product or profile data.
