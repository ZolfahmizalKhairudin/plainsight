import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../AuthContext'

const MINIMUM_SPLASH_MS = 3000

/** Show branding for at least 3 seconds and until the initial session is ready. */
export default function MobileWelcome({ children }) {
  const { loading } = useAuth()
  const [booting, setBooting] = useState(() => !!document.getElementById('initial-splash'))
  const started = useRef(null)
  if (started.current === null) started.current = Number.isFinite(window.__plainsightBootStarted)
    ? window.__plainsightBootStarted : performance.now()

  useEffect(() => {
    if (loading || !booting) return
    let frame = 0
    const remaining = Math.max(0, MINIMUM_SPLASH_MS - (performance.now() - started.current))
    const timer = window.setTimeout(() => {
      frame = requestAnimationFrame(() => {
        document.getElementById('initial-splash')?.remove()
        setBooting(false)
      })
    }, remaining)
    return () => { window.clearTimeout(timer); cancelAnimationFrame(frame) }
  }, [loading, booting])

  return <div style={{ display: 'contents' }} aria-busy={booting} inert={booting ? '' : undefined}>{children}</div>
}
