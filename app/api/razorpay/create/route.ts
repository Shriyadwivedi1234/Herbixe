import { NextRequest, NextResponse } from 'next/server'
import { getRazorpayInstance, toPaise } from '@/lib/razorpay'
import { supabaseAdmin } from '@/lib/supabase'
import { getRequestUser } from '@/lib/getRequestUser'
import { orderTotals, parseCartLines } from '@/lib/pricing'

const CUSTOMER_FIELDS = ['name', 'email', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'] as const
type CustomerField = typeof CUSTOMER_FIELDS[number]
type CheckoutCustomer = Record<CustomerField, string>
const MAX_FIELD_LENGTH = 200

/** Keep only the known checkout fields, as trimmed strings. */
function parseCustomer(input: unknown): CheckoutCustomer | null {
  if (typeof input !== 'object' || input === null) return null
  const raw = input as Record<string, unknown>
  const customer = {} as CheckoutCustomer
  for (const field of CUSTOMER_FIELDS) {
    const value = raw[field]
    if (value !== undefined && value !== null && typeof value !== 'string') return null
    customer[field] = (value ?? '').trim().slice(0, MAX_FIELD_LENGTH)
  }
  if (!customer.name || !customer.email || !customer.phone) return null
  return customer
}

interface ProductRow {
  id: string
  slug: string
  name: string
  price: number
  stock: number | null
}

// POST /api/razorpay/create — price the cart on the server, create the
// Razorpay order for that amount, and record a pending order.
// The browser sends only { items: [{ slug, qty }], customer }.
export async function POST(req: NextRequest) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  const { items, customer: rawCustomer } = (body ?? {}) as Record<string, unknown>

  const parsed = parseCartLines(items)
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const customer = parseCustomer(rawCustomer)
  if (!customer) return NextResponse.json({ error: 'Please fill all required fields.' }, { status: 400 })

  const keyId = process.env.RAZORPAY_KEY_ID
  if (!keyId || !process.env.RAZORPAY_KEY_SECRET) {
    return NextResponse.json({ error: 'Razorpay credentials not configured' }, { status: 500 })
  }

  try {
    const db = supabaseAdmin()

    // Prices come from the DB only, never from the browser.
    const slugs = parsed.lines.map(l => l.slug)
    const { data: products, error: productsError } = await db
      .from('products')
      .select('id, slug, name, price, stock')
      .in('slug', slugs)
      .eq('is_active', true)
      .returns<ProductRow[]>()
    if (productsError) {
      console.error('Razorpay create: product lookup failed:', productsError.message)
      return NextResponse.json({ error: 'Failed to create order' }, { status: 500 })
    }

    const bySlug = new Map((products ?? []).map(p => [p.slug, p]))
    const unavailable = slugs.filter(s => !bySlug.has(s))
    if (unavailable.length) {
      return NextResponse.json(
        { error: 'Some items in your cart are no longer available. Please remove them and try again.', unavailable },
        { status: 400 }
      )
    }

    const orderItems = parsed.lines.map(line => {
      const product = bySlug.get(line.slug)!
      return { product_id: product.id, slug: product.slug, product_name: product.name, price: product.price, qty: line.qty }
    })

    const outOfStock = orderItems.filter(i => {
      const stock = bySlug.get(i.slug)!.stock
      return stock !== null && i.qty > stock
    })
    if (outOfStock.length) {
      return NextResponse.json(
        { error: `Not enough stock for: ${outOfStock.map(i => i.product_name).join(', ')}` },
        { status: 400 }
      )
    }

    const { subtotal, shipping, total } = orderTotals(
      orderItems.reduce((sum, i) => sum + i.price * i.qty, 0)
    )
    const amount = toPaise(total)
    if (amount < 100) {
      return NextResponse.json({ error: 'Minimum order amount is ₹1' }, { status: 400 })
    }

    const user = await getRequestUser(req)

    const rzp      = getRazorpayInstance()
    const rzpOrder = await rzp.orders.create({ amount, currency: 'INR', receipt: `herbixe_${Date.now()}` })

    const { error: insertError } = await db.from('orders').insert({
      razorpay_order_id: rzpOrder.id,
      status: 'pending',
      subtotal,
      shipping,
      total,
      customer,
      items: orderItems,
      user_id: user?.id ?? null,
    })
    if (insertError) {
      // Without the order row a payment couldn't be matched, so don't open
      // the payment form. The unpaid Razorpay order simply expires.
      console.error('Razorpay create: order insert failed:', insertError.message)
      return NextResponse.json({ error: 'Failed to create order' }, { status: 500 })
    }

    return NextResponse.json({ data: { orderId: rzpOrder.id, amount: rzpOrder.amount, currency: rzpOrder.currency, keyId, subtotal, shipping, total } })
  } catch (err: unknown) {
    console.error('Razorpay create error:', err)
    const status = (err as { statusCode?: number })?.statusCode === 401 ? 401 : 500
    return NextResponse.json({ error: 'Failed to create order' }, { status })
  }
}
