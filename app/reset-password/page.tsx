'use client'

import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/providers/AuthProvider'

// How long to wait for Supabase to verify a reset link before giving up.
const LINK_CHECK_TIMEOUT_MS = 10_000

type LinkState = 'checking' | 'verifying' | 'error' | 'none'

function ResetPasswordForm() {
  const { user, loading, passwordRecovery, updatePassword } = useAuth()
  const router = useRouter()

  // Supabase puts the reset token (or an error such as an expired link) in
  // the URL hash, then clears it once it has created the session.
  const [linkState, setLinkState] = useState<LinkState>('checking')
  const [linkError, setLinkError] = useState('')

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    if (hash.get('error')) {
      setLinkError(hash.get('error_code') === 'otp_expired'
        ? 'This password reset link has expired or was already used.'
        : hash.get('error_description') || 'This password reset link is invalid.')
      setLinkState('error')
    } else if (hash.get('type') === 'recovery') {
      setLinkState('verifying')
    } else {
      setLinkState('none')
    }
  }, [])

  useEffect(() => {
    if (linkState !== 'verifying') return
    const timer = setTimeout(() => setLinkState('none'), LINK_CHECK_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [linkState])

  // Only a session that came from a reset link may set a password without
  // knowing the old one.
  const canReset = !!user && passwordRecovery

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setSubmitting(true)
    setError('')
    const err = await updatePassword(password)
    if (err) { setError(err); setSubmitting(false); return }
    setSuccess(true)
    setSubmitting(false)
    setTimeout(() => router.replace('/account'), 2500)
  }

  if (!success && !canReset && (loading || linkState === 'checking' || linkState === 'verifying')) {
    return <main className="page-loading">Verifying link…</main>
  }

  if (!success && !canReset) {
    return (
      <main className="auth-page">
        <div className="auth-card text-center">
          <h1 className="font-display text-3xl font-light mb-4 text-cream">Link expired</h1>
          <p className="text-mist/60 text-sm font-body leading-relaxed mb-8">
            {linkError || 'This password reset link is invalid or has expired. Open the latest link from your email, or request a new one.'}
          </p>
          <Link href="/forgot-password" className="btn-gold">Request a new link</Link>
        </div>
      </main>
    )
  }

  if (success) {
    return (
      <main className="auth-page">
        <div className="auth-card text-center">
          <div className="text-5xl mb-6">🌿</div>
          <h1 className="font-display text-3xl font-light mb-4 text-cream">Password updated</h1>
          <p className="text-mist/60 text-sm font-body leading-relaxed mb-8">
            You&apos;re signed in. Taking you to your account…
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link href="/" className="font-display text-gold text-2xl tracking-widest font-light block mb-10">
          Herb<span className="italic text-sage">ixe</span>
        </Link>
        <p className="text-[10px] tracking-[0.35em] uppercase text-gold font-body mb-2">Reset access</p>
        <h1 className="font-display text-4xl font-light mb-8 text-cream">Set a new password</h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="form-label">New Password</label>
            <input type="password" required minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="form-input" />
          </div>
          <div>
            <label className="form-label">Confirm Password</label>
            <input type="password" required minLength={6} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="form-input" />
          </div>
          {error && <p className="text-red-400 text-xs font-body">{error}</p>}
          <button type="submit" disabled={submitting} className="btn-gold w-full disabled:opacity-50">
            {submitting ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>
    </main>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="page-loading">Loading…</main>}>
      <ResetPasswordForm />
    </Suspense>
  )
}