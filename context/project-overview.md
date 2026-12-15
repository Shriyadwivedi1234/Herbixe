# Herbixe

## Overview

Herbixe is the online store for a premium herbal / Ayurvedic haircare brand
made in India. It sells herbal hair pastes, herbal oils, scalp care and
ritual kits to shoppers in India. Shoppers browse products, add them to a
cart, pay through Razorpay (UPI, card, netbanking) and track delivery. Orders
are shipped through Shiprocket. Email goes out through Resend. The site also
tells the brand story (our story, sustainability, ingredients) and has a hair
quiz. Store staff use an admin panel to manage orders and fulfilment.

This Next.js project is the live, current codebase (deployed on Vercel). The
older Vite/React version is retired and must not be used as a reference.

## Goals

1. Take payments safely: the server decides every amount a customer is
   charged, and no order data is exposed without authorization.
2. Every paid order is recorded as `paid` reliably, even if the customer's
   browser closes before verification, and can then be fulfilled through
   Shiprocket.
3. Give a premium brand experience (3D hero, motion, botanical visual
   language) that still loads well on mobile.
4. Let admins see revenue and order status and move orders through
   `paid → processing → shipped → delivered`.

## Core User Flow

1. Shopper lands on the home page (3D hero, philosophy, products,
   ingredients, process, testimonials).
2. Shopper browses `/products` (category filters) and opens
   `/products/[slug]`.
3. Shopper adds items to the cart (Zustand, saved in localStorage) and
   opens the cart drawer.
4. Shopper signs in or signs up (Supabase Auth). Checkout currently
   requires login.
5. Shopper enters contact and shipping details on `/checkout`. The server
   creates a Razorpay order and saves a `pending` order row.
6. Shopper pays in the Razorpay modal. `/api/razorpay/verify` checks the
   signature, marks the order `paid` and sends a confirmation email.
7. Shopper lands on `/checkout/success`.
8. Admin sees the order in `/admin/orders`, creates a Shiprocket shipment
   and updates the status. Shipping and delivery emails are sent.
9. Shopper tracks the order on `/track-order` (signed-in only, shows
   their own orders) or sees order history in `/account`.

## Features

### Storefront

- Landing page with a React Three Fiber hero scene, Framer Motion sections
  and a custom cursor
- Product listing with category filters, and product detail pages
- Hair quiz (`/hair-quiz`)
- Content pages: our story, sustainability, contact, privacy, terms,
  refund, returns

### Commerce

- Cart drawer with a persisted cart (Zustand + localStorage)
- Razorpay checkout. Shipping is free from ₹999, otherwise ₹60
- Order confirmation, shipping and delivery emails (Resend)
- Order tracking through Shiprocket

### Accounts

- Supabase email/password sign up and sign in, with a welcome email
- Account page: profile, order history, saved addresses

### Admin

- Admin dashboard with stats (revenue, order counts, status breakdown)
- Order list (filter, paginate) and order detail with status updates
- Create a Shiprocket shipment for an order

## Scope

### In Scope

- Fixing live security issues in the payment, order and signup routes
- A Razorpay webhook so payment status is reliable
- Making the database schema consistent (`customers` vs `profiles`)
- Product photos, SEO
  (sitemap, robots, OG images, Product JSON-LD), mobile and reduced-motion
  performance

### Out of Scope

- The retired Vite/React version of the site
- WhatsApp notifications, subscriptions and body-care categories (README
  roadmap, not planned for now)
- Changing payment provider, shipping provider or hosting

## Success Criteria

1. A tampered checkout request cannot change the amount charged. The
   Razorpay amount always matches server-side prices.
2. No API route returns another user's orders or personal data. Admin-only
   routes reject non-admins.
3. A payment captured by Razorpay always results in a `paid` order, even if
   `/verify` never runs (webhook), and replaying the webhook is harmless.
4. `database/schema.sql` matches the live Supabase database.
5. A signed-in customer can complete checkout end to end, and an admin can
   ship and deliver that order.
6. `npm run build` passes.
