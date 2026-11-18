import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../AuthContext'

// Long enough to avoid a flash of branding, short enough not to delay the app.
const MINIMUM_SPLASH_MS = 700

/** Show branding briefly and until the initial session is ready. */
export default function MobileWelcome({ children }) {
  const { loading } = useAuth()
  const [booting, setBooting] = useState(() => !!document.getElementById('initial-splash'))
  const started = useRef(null)
  if (started.current === null)
    started.current = Number.isFinite(window.__plainsightBootStarted)
      ? window.__plainsightBootStarted
      : performance.now()

  useEffect(() => {
    if (loading || !booting) return
    let frame = 0,
      exitTimer = 0
    const remaining = Math.max(0, MINIMUM_SPLASH_MS - (performance.now() - started.current))
    const timer = window.setTimeout(() => {
      const splash = document.getElementById('initial-splash')
      splash?.setAttribute('data-leaving', 'true')
      exitTimer = window.setTimeout(
        () => {
          frame = requestAnimationFrame(() => {
            splash?.remove()
            setBooting(false)
          })
        },
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180
      )
    }, remaining)
    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(exitTimer)
      cancelAnimationFrame(frame)
      document.getElementById('initial-splash')?.removeAttribute('data-leaving')
    }
  }, [loading, booting])

  return (
    <div style={{ display: 'contents' }} aria-busy={booting} inert={booting ? '' : undefined}>
      {children}
    </div>
  )
}
