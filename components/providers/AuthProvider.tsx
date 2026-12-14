'use client'

import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

// Set when the user arrives through a password-reset email link; kept for the
// browser tab so /reset-password survives a reload. Cleared once the password
// is changed or the user signs out.
const RECOVERY_FLAG = 'herbixe-password-recovery'

interface AuthContextValue {
  user: User | null
  loading: boolean
  signIn: (email: string, password: string, captchaToken?: string) => Promise<string | null>
  signUp: (email: string, password: string, name: string, captchaToken?: string) => Promise<string | null>
  resetPassword: (email: string, captchaToken?: string) => Promise<string | null>
  updatePassword: (newPassword: string) => Promise<string | null>
  /** True while the session came from a password-reset link. */
  passwordRecovery: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const welcomedUserIds = useRef(new Set<string>())
  const router = useRouter()

  useEffect(() => {
    setPasswordRecovery(sessionStorage.getItem(RECOVERY_FLAG) === '1')

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      setLoading(false)

      // Reset-link sessions go to the set-new-password page. This also covers
      // Supabase falling back to the Site URL when /reset-password isn't in
      // the allowed redirect URLs.
      if (event === 'PASSWORD_RECOVERY') {
        sessionStorage.setItem(RECOVERY_FLAG, '1')
        setPasswordRecovery(true)
        if (window.location.pathname !== '/reset-password') router.replace('/reset-password')
      }
      if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem(RECOVERY_FLAG)
        setPasswordRecovery(false)
      }

      // On sign-in, make sure the customer record exists (sends the welcome
      // email the first time only). Runs here rather than after signUp
      // because email confirmation is on, so signUp has no session yet.
      if (event === 'SIGNED_IN' && session && !welcomedUserIds.current.has(session.user.id)) {
        welcomedUserIds.current.add(session.user.id)
        fetch('/api/signup/welcome', {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.access_token}` },
        }).catch(() => {})
      }
    })
    return () => subscription.unsubscribe()
  }, [router])

  const signIn = useCallback(async (email: string, password: string, captchaToken?: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    })
    return error?.message ?? null
  }, [])

  const signUp = useCallback(async (email: string, password: string, name: string, captchaToken?: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, captchaToken },
    })
    if (error) return error.message
    return null
  }, [])

  // Supabase reports success whether or not the account exists, so this
  // can't be used to find out which emails are registered.
  const resetPassword = useCallback(async (email: string, captchaToken?: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
      captchaToken,
    })
    return error?.message ?? null
  }, [])

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return error.message
    sessionStorage.removeItem(RECOVERY_FLAG)
    setPasswordRecovery(false)
    // Sign out any other device still using the old password.
    await supabase.auth.signOut({ scope: 'others' })
    return null
  }, [])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, resetPassword, updatePassword, passwordRecovery, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
