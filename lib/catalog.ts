import { createClient } from '@supabase/supabase-js'
import { Product } from '@/types'

/**
 * Product catalogue, read from the Supabase `products` table — the single
 * source of truth for products and prices. Server components only.
 *
 * Uses the anon key: RLS lets anyone read active products, so the service
 * role isn't needed here.
 */

/** Pages that read the catalogue re-fetch it at most this often (seconds). */
export const CATALOG_REVALIDATE_SECONDS = 300

const PRODUCT_COLUMNS =
  'id, name, slug, category, price, original_price, size, description, long_description, ' +
  'ingredients, benefits, how_to_use, badge, icon, stock, images, rating, review_count, created_at'

interface ProductRow {
  id: string
  name: string
  slug: string
  category: string
  price: number
  original_price: number | null
  size: string
  description: string
  long_description: string | null
  ingredients: string[] | null
  benefits: string[] | null
  how_to_use: string | null
  badge: string | null
  icon: string | null
  stock: number | null
  images: string[] | null
  rating: number | string | null
  review_count: number | null
  created_at: string
}

function db() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category as Product['category'],
    price: row.price,
    original_price: row.original_price ?? undefined,
    size: row.size,
    description: row.description,
    long_description: row.long_description ?? row.description,
    ingredients: row.ingredients ?? [],
    benefits: row.benefits ?? [],
    how_to_use: row.how_to_use ?? '',
    badge: row.badge ?? undefined,
    icon: row.icon ?? '🌿',
    stock: row.stock ?? 0,
    images: row.images ?? [],
    rating: Number(row.rating ?? 0),
    review_count: row.review_count ?? 0,
    created_at: row.created_at,
  }
}

/** All active products, oldest first (the catalogue's display order). */
export async function getActiveProducts(): Promise<Product[]> {
  const { data, error } = await db()
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('is_active', true)
    .order('created_at', { ascending: true })
    .returns<ProductRow[]>()
  // Throw so Next.js keeps serving the last good page instead of an empty one.
  if (error) throw new Error(`Failed to load products: ${error.message}`)
  return (data ?? []).map(toProduct)
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const { data, error } = await db()
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('slug', slug)
    .eq('is_active', true)
    .returns<ProductRow[]>()
    .maybeSingle()
  if (error) throw new Error(`Failed to load product: ${error.message}`)
  return data ? toProduct(data) : null
}
