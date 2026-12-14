import { NextRequest, NextResponse } from 'next/server'
import { getActiveProducts } from '@/lib/catalog'

// GET /api/products?category=<category> — active products from the DB.
export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category')

  try {
    const products = await getActiveProducts()
    const data = category && category !== 'all'
      ? products.filter(p => p.category === category)
      : products
    return NextResponse.json({ data })
  } catch (err) {
    console.error('Products API error:', err)
    return NextResponse.json({ error: 'Failed to load products' }, { status: 500 })
  }
}
