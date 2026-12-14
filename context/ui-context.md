# UI Context

## Theme

Dark only, with no light mode. The look is a luxurious botanical
apothecary: deep earthy near-black backgrounds, moss and forest greens,
gold accents and cream text. Headings use an elegant serif. Small labels
are uppercase with wide letter spacing. Surfaces are soft gradient
panels with thin gold borders. Motion is slow and calm (fade-up, float,
marquee), and the hero has a 3D scene.

## Colors

Colors are defined as Tailwind colors in `tailwind.config.ts` (use classes
such as `text-gold` or `bg-dark`). A subset is also defined as CSS
variables in `app/globals.css`. Use these tokens and don't hardcode hex
values. Opacity variants (`text-mist/55`, `border-gold/15`) are the
normal way to make muted shades.

| Role               | Tailwind token | CSS variable | Value     |
| ------------------ | -------------- | ------------ | --------- |
| Page background    | `dark`         | `--dark`     | `#1a1208` |
| Deep surface       | `forest`       | —            | `#0d1f0e` |
| Input surface      | `bark`         | `--bark`     | `#2c1f0e` |
| Ink (deepest)      | `ink`          | —            | `#0a0f0a` |
| Primary text       | `cream`        | `--cream`    | `#f5f0e8` |
| Muted text         | `mist` (+ opacity) | `--mist` | `#d4e0ca` |
| Primary accent     | `gold`         | `--gold`     | `#c9a84c` |
| Accent light/dark  | `gold-lt` / `gold-dk` | —     | `#e8c96a` / `#8b6914` |
| Secondary green    | `moss` / `sage` / `fern` | `--moss`, `--sage` | `#4a5e3a` / `#7a9e6e` / `#2d5a2d` |
| Earth              | `earth`        | `--earth`    | `#8b6914` |
| Border             | `gold/15`–`gold/25` | —       | gold at low opacity |
| Error / Success    | not defined yet | —           | open question |

## Typography

| Role               | Font               | Tailwind class |
| ------------------ | ------------------ | -------------- |
| Display / headings | Cormorant Garamond | `font-display` |
| UI / body text     | Jost (weight 300 by default) | `font-body` |

Both fonts are loaded from Google Fonts in `app/layout.tsx`. Small labels
use `text-[10px] tracking-[0.4em] uppercase`.

## Border Radius

| Context                         | Class                   |
| ------------------------------- | ----------------------- |
| Buttons, inputs, pills, panels  | none (square corners)   |
| Product cards / image tiles     | `rounded-2xl`           |
| Badges, dots, cart count        | `rounded-full`          |

## Component Library

There is no third-party component library. Shared styles are Tailwind
`@layer components` classes in `app/globals.css`. Reuse these before
adding new ones:

- Layout: `page-main`, `page-container`, `page-container-wide`,
  `page-breadcrumb`, `page-title`, `page-subtitle`, `page-loading`
- Headings: `section-tag`, `section-tag-center`
- Buttons: `btn-gold` (primary), `btn-outline` (secondary)
- Surfaces: `panel`, `panel-moss`, `auth-card`, `auth-page`
- Forms: `form-label`, `form-input`
- Filters: `pill`, `pill-active`
- Text: `content-prose`

React components live in `components/ui/` (ProductCard, CartDrawer,
CustomCursor) and `components/layout/` (Navbar, Footer, ContentPage).

## Layout Patterns

- Site shell: `ConditionalSiteShell` shows Navbar, CartDrawer, content and
  Footer. `/login` and `/signup` are bare (no navbar or footer).
- Pages: `page-main` (top padding below the fixed navbar, with a radial
  moss glow) wrapping `page-container` (max 1200px) or
  `page-container-wide` (max 1300px).
- Admin: a sticky `panel` sidebar (`md:w-56`) next to the content, stacked
  on mobile.
- Cart: a drawer that slides in from the side.
- Content pages (legal, story) use `components/layout/ContentPage.tsx`.
- Custom cursor: shown on `pointer: fine` devices only.

## Icons

There is no icon library. Products and admin navigation use emoji
(🌿 🌺 📦 📊). Real product photos are planned to replace product emoji.
