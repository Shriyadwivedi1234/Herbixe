-- Herbixe — add the 4 body products to the DB (DB is the product source of truth)
-- Date: 2026-12-15
--
-- Why: lib/products.ts had 10 products, the DB only 6. The DB is now the
-- single source of truth for products and prices, so the 4 body products
-- (demo data, copied from lib/products.ts) are added here. The existing 6
-- DB products are left untouched.
--
-- Also widens products_category_check: the live DB only allowed the 4 hair
-- categories. The new list matches database/schema.sql.
--
-- Safe to run more than once (slug conflicts are skipped).
-- How to run: Supabase → SQL Editor → paste this whole file → Run.

begin;

alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check
  check (category in ('hair-paste','herbal-oil','scalp-care','premium-package',
                      'body-wash','body-lotion','body-scrub','body-oil'));

insert into public.products (
  name, slug, category, price, original_price, size, description,
  long_description, ingredients, benefits, how_to_use, badge, icon, stock,
  images, rating, review_count
)
select
  name, slug, category, price, original_price, size, description,
  long_description, ingredients, benefits, how_to_use, badge, icon, stock,
  images, rating, review_count
from jsonb_to_recordset($json$
[
  {
    "name": "Rose & Saffron Body Wash",
    "slug": "rose-saffron-body-wash",
    "category": "body-wash",
    "price": 449,
    "original_price": null,
    "size": "250ml",
    "description": "A gentle, sulfate-free body wash infused with rose water and Kashmiri saffron. Leaves skin luminous and softly scented.",
    "long_description": "Our Rose & Saffron Body Wash is a daily luxury — a sulfate-free, pH-balanced formula enriched with real rose water, saffron threads, and aloe vera. It cleanses without stripping, leaving your skin glowing, hydrated, and delicately fragrant.",
    "ingredients": [
      "Rose Water",
      "Saffron",
      "Aloe Vera",
      "Glycerin"
    ],
    "benefits": [
      "Gentle sulfate-free cleansing",
      "Brightens and evens skin tone",
      "Hydrates without residue",
      "Delicate botanical fragrance"
    ],
    "how_to_use": "Lather onto wet skin in circular motions. Rinse thoroughly. Follow with body lotion or oil for best results. Suitable for daily use.",
    "badge": "New",
    "icon": "🌹",
    "stock": 45,
    "images": [],
    "rating": 4.8,
    "review_count": 34
  },
  {
    "name": "Turmeric Glow Body Lotion",
    "slug": "turmeric-glow-body-lotion",
    "category": "body-lotion",
    "price": 549,
    "original_price": null,
    "size": "200ml",
    "description": "A rich yet fast-absorbing body lotion with wild turmeric, shea butter, and ashwagandha for radiant, even-toned skin.",
    "long_description": "Turmeric Glow Body Lotion is our most indulgent body treatment — a creamy, non-greasy formula powered by wild Kasturi turmeric, organic shea butter, and ashwagandha. It targets uneven tone, dryness, and dullness, leaving skin visibly brighter and deeply nourished.",
    "ingredients": [
      "Wild Turmeric",
      "Shea Butter",
      "Ashwagandha",
      "Coconut Oil"
    ],
    "benefits": [
      "Brightens and evens skin tone",
      "Deep hydration without greasiness",
      "Anti-inflammatory & soothing",
      "Visible glow in 2–4 weeks"
    ],
    "how_to_use": "Apply generously to clean, damp skin after bathing. Massage in upward strokes. Use daily for best results. Pairs beautifully with Rose & Saffron Body Wash.",
    "badge": "New",
    "icon": "🫙",
    "stock": 35,
    "images": [],
    "rating": 4.9,
    "review_count": 28
  },
  {
    "name": "Coffee & Walnut Body Scrub",
    "slug": "coffee-walnut-body-scrub",
    "category": "body-scrub",
    "price": 499,
    "original_price": null,
    "size": "200g",
    "description": "An invigorating exfoliating scrub with cold-pressed coffee, crushed walnut, and raw honey. Polishes away dead skin for silky smoothness.",
    "long_description": "Coffee & Walnut Body Scrub is a weekly ritual for glowing skin — finely ground coffee beans and walnut shell powder slough away dead cells while raw honey and almond oil nourish underneath. The caffeine boost also helps tighten and tone.",
    "ingredients": [
      "Coffee",
      "Walnut Shell",
      "Raw Honey",
      "Almond Oil"
    ],
    "benefits": [
      "Exfoliates dead skin cells",
      "Caffeine firms and tones",
      "Reduces appearance of cellulite",
      "Leaves skin silky smooth"
    ],
    "how_to_use": "Massage onto damp skin in circular motions, focusing on elbows, knees, and rough patches. Rinse thoroughly. Use 1–2 times weekly. Follow with body lotion.",
    "badge": null,
    "icon": "☕",
    "stock": 40,
    "images": [],
    "rating": 4.7,
    "review_count": 19
  },
  {
    "name": "Moringa & Vetiver Body Oil",
    "slug": "moringa-vetiver-body-oil",
    "category": "body-oil",
    "price": 699,
    "original_price": null,
    "size": "100ml",
    "description": "A lightweight dry-oil blend with moringa, vetiver, and jojoba. Absorbs instantly for deep nourishment with zero greasiness.",
    "long_description": "Moringa & Vetiver Body Oil is a fast-absorbing dry oil that delivers intense hydration without the sticky residue. Cold-pressed moringa oil repairs skin barrier, vetiver cools and calms, and jojoba mimics your skin's natural sebum for effortless absorption.",
    "ingredients": [
      "Moringa Oil",
      "Vetiver",
      "Jojoba",
      "Vitamin E"
    ],
    "benefits": [
      "Instant absorption, zero grease",
      "Repairs dry and damaged skin",
      "Cooling and grounding aroma",
      "Rich in antioxidants and vitamins"
    ],
    "how_to_use": "Apply 3–5 drops to damp skin after bathing and massage in. Can also be used as a pre-bath oil or mixed with body lotion for extra hydration. Use daily.",
    "badge": null,
    "icon": "🍃",
    "stock": 30,
    "images": [],
    "rating": 4.8,
    "review_count": 22
  }
]$json$::jsonb) as t(
  name text, slug text, category text, price integer, original_price integer,
  size text, description text, long_description text, ingredients text[],
  benefits text[], how_to_use text, badge text, icon text, stock integer,
  images text[], rating numeric, review_count integer
)
on conflict (slug) do nothing;

commit;

-- Check (optional): should list 10 active products.
-- select slug, category, price, is_active from public.products order by category, slug;
