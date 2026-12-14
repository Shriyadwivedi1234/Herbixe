'use client'

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

// Minimal hCaptcha widget, loaded straight from js.hcaptcha.com (no npm dependency).
// The token it produces is passed to Supabase Auth as `captchaToken`; Supabase
// verifies it server-side with the hCaptcha secret configured in the dashboard.

interface HCaptchaApi {
  render: (container: HTMLElement, params: Record<string, unknown>) => string
  reset: (widgetId?: string) => void
  remove: (widgetId?: string) => void
}

declare global {
  interface Window {
    hcaptcha?: HCaptchaApi
    __herbixeHcaptchaOnLoad?: () => void
  }
}

const SCRIPT_SRC = 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=__herbixeHcaptchaOnLoad'

let scriptPromise: Promise<HCaptchaApi> | null = null

function loadHCaptcha(): Promise<HCaptchaApi> {
  if (window.hcaptcha) return Promise.resolve(window.hcaptcha)
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    window.__herbixeHcaptchaOnLoad = () => {
      if (window.hcaptcha) resolve(window.hcaptcha)
      else reject(new Error('hCaptcha failed to initialise'))
    }
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('hCaptcha script failed to load'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export const HCAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_HCAPTCHA_SITE_KEY ?? ''

export interface HCaptchaHandle {
  reset: () => void
}

interface HCaptchaProps {
  onVerify: (token: string) => void
  onExpire: () => void
  onError?: (message: string) => void
}

const HCaptcha = forwardRef<HCaptchaHandle, HCaptchaProps>(function HCaptcha(
  { onVerify, onExpire, onError },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  // Keep the latest callbacks without re-rendering the widget.
  const callbacks = useRef({ onVerify, onExpire, onError })
  callbacks.current = { onVerify, onExpire, onError }

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (window.hcaptcha && widgetIdRef.current !== null) {
        window.hcaptcha.reset(widgetIdRef.current)
      }
    },
  }))

  useEffect(() => {
    if (!HCAPTCHA_SITE_KEY) return
    let cancelled = false

    loadHCaptcha()
      .then(api => {
        if (cancelled || !containerRef.current) return
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: HCAPTCHA_SITE_KEY,
          theme: 'dark',
          callback: (token: string) => callbacks.current.onVerify(token),
          'expired-callback': () => callbacks.current.onExpire(),
          'chalexpired-callback': () => callbacks.current.onExpire(),
          'error-callback': () => {
            callbacks.current.onExpire()
            callbacks.current.onError?.('Captcha error. Please try again.')
          },
        })
      })
      .catch(() => {
        if (!cancelled) callbacks.current.onError?.('Could not load captcha. Check your connection and refresh.')
      })

    return () => {
      cancelled = true
      if (window.hcaptcha && widgetIdRef.current !== null) {
        window.hcaptcha.remove(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
  }, [])

  if (!HCAPTCHA_SITE_KEY) return null
  return <div ref={containerRef} />
})

export default HCaptcha
