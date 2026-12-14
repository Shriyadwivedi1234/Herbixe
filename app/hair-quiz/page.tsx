import { getActiveProducts } from '@/lib/catalog'
import HairQuizClient from './HairQuizClient'

export const revalidate = 300 // CATALOG_REVALIDATE_SECONDS (must be a literal)

export default async function HairQuizPage() {
  const products = await getActiveProducts()
  return <HairQuizClient products={products} />
}
