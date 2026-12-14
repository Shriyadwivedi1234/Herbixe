/**
 * Pricing rules shared by the browser (cart/checkout display) and the server
 * (order creation). The server's result is the one that gets charged.
 * All amounts are whole rupees.
 */

export const FREE_SHIPPING_THRESHOLD = 999
export const SHIPPING_FEE = 60
export const MAX_QTY_PER_ITEM = 10
export const MAX_LINE_ITEMS = 20

export interface OrderTotals {
  subtotal: number
  shipping: number
  total: number
}

export function orderTotals(subtotal: number): OrderTotals {
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE
  return { subtotal, shipping, total: subtotal + shipping }
}

/** What the browser sends to create an order: product slug and quantity only. */
export interface CartLine {
  slug: string
  qty: number
}

const SLUG_RE = /^[a-z0-9-]{1,100}$/

/**
 * Validate an untrusted cart payload. Returns the lines with duplicate slugs
 * merged, or an error message.
 */
export function parseCartLines(input: unknown): { lines: CartLine[] } | { error: string } {
  if (!Array.isArray(input) || input.length === 0) return { error: 'Cart is empty' }
  if (input.length > MAX_LINE_ITEMS) return { error: 'Too many items in cart' }

  const qtyBySlug = new Map<string, number>()
  for (const raw of input) {
    if (typeof raw !== 'object' || raw === null) return { error: 'Invalid cart item' }
    const { slug, qty } = raw as Record<string, unknown>
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) return { error: 'Invalid cart item' }
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1) return { error: 'Invalid quantity' }
    qtyBySlug.set(slug, (qtyBySlug.get(slug) ?? 0) + qty)
  }

  for (const qty of Array.from(qtyBySlug.values())) {
    if (qty > MAX_QTY_PER_ITEM) return { error: `Maximum ${MAX_QTY_PER_ITEM} of each product per order` }
  }

  return { lines: Array.from(qtyBySlug, ([slug, qty]) => ({ slug, qty })) }
}
