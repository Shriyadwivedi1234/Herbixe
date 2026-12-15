'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRequireAuth } from '@/lib/requireAuth'
import { supabase } from '@/lib/supabase'
import type { OrderItem, OrderStatus } from '@/types'

// Shape returned by GET /api/orders (no address or phone).
interface TrackedOrder {
  id: string
  status: OrderStatus
  total: number
  items: Pick<OrderItem, 'product_name' | 'qty'>[]
  created_at: string
  shiprocket_order_id: string | null
}

interface TrackActivity {
  activity?: string
  location?: string
  date?: string
}

interface Shipment {
  awb_code?: string
  courier_name?: string
  current_status?: string
  shipment_track_activities?: TrackActivity[]
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-400/20 text-yellow-400',
  paid: 'bg-blue-400/20 text-blue-400',
  processing: 'bg-blue-300/20 text-blue-300',
  shipped: 'bg-sage/20 text-sage',
  delivered: 'bg-green-400/20 text-green-400',
  cancelled: 'bg-red-400/20 text-red-400',
}

export default function TrackOrderPage() {
  const { user, loading: authLoading } = useRequireAuth()
  const [orders, setOrders] = useState<TrackedOrder[] | null>(null)
  const [error, setError] = useState('')
  const [tracking, setTracking] = useState<Record<string, Shipment[]>>({})
  const [trackingLoading, setTrackingLoading] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    const load = async () => {
      setError('')
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) return
        const r = await fetch('/api/orders', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        const json = await r.json()
        if (!r.ok || json.error) { setError(json.error || 'Unable to fetch orders.'); return }
        setOrders(json.data || [])
      } catch {
        setError('Unable to fetch orders. Please try again.')
      }
    }
    load()
  }, [user])

  const loadTracking = async (order: TrackedOrder) => {
    if (!order.shiprocket_order_id) return
    setTrackingLoading(order.id)
    try {
      const r = await fetch(`/api/shiprocket/track?order_id=${encodeURIComponent(order.shiprocket_order_id)}`)
      const json = await r.json()
      if (json.data) {
        const list: Shipment[] = Array.isArray(json.data) ? json.data : [json.data]
        setTracking(prev => ({ ...prev, [order.id]: list }))
      }
    } catch {
      // tracking failed silently
    } finally {
      setTrackingLoading(null)
    }
  }

  const loading = authLoading || (!!user && orders === null && !error)

  return (
    <main className="page-main">
      <div className="page-container max-w-[760px]">
        <nav className="page-breadcrumb">
          <Link href="/" className="hover:text-gold transition-colors">Home</Link>
          <span>/</span>
          <span className="text-gold">Track Order</span>
        </nav>

        <div className="panel mb-8">
          <p className="section-tag mb-6">Track Order</p>
          <h1 className="page-title">Where is my ritual?</h1>
          <p className="page-subtitle mb-0">Your orders and their delivery status.</p>
        </div>

        <div className="panel-moss">
          {loading && <p className="text-mist/50 font-body text-sm">Loading your orders…</p>}
          {error && <p className="text-red-400 text-sm font-body mb-4">{error}</p>}
          {orders && orders.length === 0 && (
            <div>
              <p className="text-mist/50 font-body text-sm mb-4">You have no orders yet.</p>
              <Link href="/products" className="btn-gold inline-block">Shop products</Link>
            </div>
          )}
          {orders && orders.length > 0 && (
            <ul className="space-y-6">
              {orders.map((o) => (
                <li key={o.id} className="border border-gold/15 p-5 bg-bark/30">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <span className={`text-xs tracking-widest uppercase font-body px-2 py-1 ${STATUS_COLORS[o.status] || ''}`}>
                        {o.status}
                      </span>
                    </div>
                    <p className="font-display text-2xl text-cream">₹{o.total?.toLocaleString()}</p>
                  </div>
                  <p className="text-mist/40 text-xs font-body mb-1">Order: {o.id.slice(0, 8)}</p>
                  <p className="text-mist/40 text-xs font-body mb-3">{new Date(o.created_at).toLocaleDateString()}</p>

                  {/* Items */}
                  {Array.isArray(o.items) && (
                    <div className="border-t border-gold/10 pt-3 mb-3">
                      {o.items.map((item, i) => (
                        <p key={i} className="text-xs text-mist/60 font-body">{item.product_name} x{item.qty}</p>
                      ))}
                    </div>
                  )}

                  {/* Shiprocket tracking */}
                  {o.shiprocket_order_id && (
                    <div className="border-t border-gold/10 pt-3 mt-3">
                      {!tracking[o.id] ? (
                        <button
                          onClick={() => loadTracking(o)}
                          disabled={trackingLoading === o.id}
                          className="text-xs text-gold font-body tracking-widest uppercase hover:underline disabled:opacity-50"
                        >
                          {trackingLoading === o.id ? 'Loading…' : 'View Live Tracking →'}
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs text-gold font-body tracking-widest uppercase mb-2">Shipment Tracking</p>
                          {tracking[o.id].map((t, i) => (
                            <div key={i} className="text-xs font-body">
                              {t.awb_code && <p className="text-mist/60">AWB: {t.awb_code}</p>}
                              {t.courier_name && <p className="text-mist/60">Courier: {t.courier_name}</p>}
                              {t.current_status && <p className="text-cream">Status: {t.current_status}</p>}
                              {Array.isArray(t.shipment_track_activities) && t.shipment_track_activities.length > 0 && (
                                <div className="mt-2 space-y-1 border-l border-gold/20 pl-3">
                                  {t.shipment_track_activities.slice(0, 5).map((a, j) => (
                                    <div key={j}>
                                      <p className="text-mist/50">{a.activity}</p>
                                      <p className="text-mist/30 text-[10px]">{a.location} — {a.date}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  )
}
