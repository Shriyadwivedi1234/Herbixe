import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getActiveProducts, getProductBySlug } from '@/lib/catalog'
import ProductDetailClient from './ProductDetailClient'

interface Props { params: { slug: string } }

// Pages are built for every active product and refreshed from the DB at
// most every 5 minutes. Products added later are built on first visit.
export const revalidate = 300 // CATALOG_REVALIDATE_SECONDS (must be a literal)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug(params.slug)
  if (!product) return { title: 'Not Found' }
  return {
    title:       `${product.name} — Herbixe`,
    description: product.description,
  }
}

export async function generateStaticParams() {
  const products = await getActiveProducts()
  return products.map(p => ({ slug: p.slug }))
}

export default async function ProductPage({ params }: Props) {
  const products = await getActiveProducts()
  const product = products.find(p => p.slug === params.slug)
  if (!product) notFound()

  const related = products
    .filter(p => p.id !== product.id && p.category === product.category)
    .slice(0, 3)

  return <ProductDetailClient product={product} related={related} />
}
