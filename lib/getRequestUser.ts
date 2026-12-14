import { NextRequest } from 'next/server'
import { createClient, User } from '@supabase/supabase-js'

/**
 * Server-only: return the Supabase user behind the request's
 * `Authorization: Bearer <access token>` header, or null if the header is
 * missing or the token is invalid/expired.
 */
export async function getRequestUser(req: NextRequest): Promise<User | null> {
  const authHeader = req.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) return null

  const sb = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    }
  )
  const { data: { user }, error } = await sb.auth.getUser()
  if (error || !user) return null
  return user
}
