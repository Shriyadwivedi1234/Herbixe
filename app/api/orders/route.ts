import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getRequestUser } from '@/lib/getRequestUser'

export const dynamic = 'force-dynamic'

// Fields the track-order page needs. No customer snapshot (name, phone,
// address) and no payment ids.
const TRACKING_FIELDS =
  'id, status, total, items, created_at, shiprocket_order_id, tracking_id, shipped_at, delivered_at'

// GET /api/orders: the signed-in user's own orders, newest first.
export async function GET(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { data, error } = await supabaseAdmin()
      .from('orders')
      .select(TRACKING_FIELDS)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (error) throw error
    return NextResponse.json({ data: data ?? [] })
  } catch (err) {
    console.error('Orders fetch error:', err)
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 })
  }
}
