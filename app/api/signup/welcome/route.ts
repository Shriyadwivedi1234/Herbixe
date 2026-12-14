import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { getRequestUser } from '@/lib/getRequestUser'
import { sendWelcomeEmail } from '@/lib/email'

const MAX_NAME_LENGTH = 80

// POST /api/signup/welcome — create the signed-in user's customers row and,
// the first time only, send them a welcome email.
//
// Called by AuthProvider on SIGNED_IN with the user's access token. The user
// id, email and name all come from the verified token, never from the body.
// Safe to call repeatedly: once the customers row exists, it does nothing.
export async function POST(req: NextRequest) {
  const user = await getRequestUser(req)
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  if (!user.email || !user.email_confirmed_at) {
    return NextResponse.json({ error: 'Email not confirmed' }, { status: 403 })
  }

  const metaName = user.user_metadata?.full_name
  const name = typeof metaName === 'string' && metaName.trim()
    ? metaName.trim().slice(0, MAX_NAME_LENGTH)
    : null

  try {
    const db = supabaseAdmin()

    // Insert only if missing. With ignoreDuplicates the returned rows are
    // empty when the row already existed, so the email goes out once.
    const { data: inserted, error } = await db
      .from('customers')
      .upsert({ id: user.id, name }, { onConflict: 'id', ignoreDuplicates: true })
      .select('id')

    if (error) {
      console.error('Welcome: customers insert failed:', error.message)
      return NextResponse.json({ error: 'Could not create customer record' }, { status: 500 })
    }

    const isNewCustomer = (inserted?.length ?? 0) > 0
    if (isNewCustomer) {
      try {
        await sendWelcomeEmail(user.email, name ?? 'there')
      } catch (e) {
        console.error('Welcome email failed:', e)
      }
    }

    return NextResponse.json({ data: { created: isNewCustomer } })
  } catch (err) {
    console.error('Welcome API error:', err)
    return NextResponse.json({ error: 'Welcome failed' }, { status: 500 })
  }
}
