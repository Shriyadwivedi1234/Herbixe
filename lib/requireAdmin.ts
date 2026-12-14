import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getRequestUser } from '@/lib/getRequestUser'

/**
 * Verify the request comes from an admin user.
 * Returns the user ID if admin, or null if not.
 */
export async function getAdminUserId(req: NextRequest): Promise<string | null> {
  const user = await getRequestUser(req)
  if (!user) return null

  const db = supabaseAdmin()
  const { data: profile } = await db.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!profile?.role || !['admin', 'staff'].includes(profile.role)) return null

  return user.id
}

export function unauthorizedResponse() {
  return NextResponse.json({ error: 'Unauthorized — admin access required' }, { status: 403 })
}
