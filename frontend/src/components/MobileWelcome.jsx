import { useTheme } from '../services/theme'
import { useEffect, useState } from 'react'
import './MobileWelcome.css'
const SEEN = 'plainsight.brandSplash.v5'
function shouldWelcome() {
  if (window.location.pathname !== '/') return false
  try { return !sessionStorage.getItem(SEEN) } catch { return true }
}
export default function MobileWelcome({ children }) {
  const [open, setOpen] = useState(shouldWelcome)
  const { theme } = useTheme()
  const dark = theme === 'dark'
  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(SEEN, '1') } catch { /* Continue without storage. */ }
      setOpen(false)
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [open])
  if (!open) return children
  return <main className={`mobile-welcome${dark ? ' mobile-welcome--dark' : ''}`} aria-labelledby="mobile-welcome-title">
    <div className="mobile-welcome__content">
      <img className="mobile-welcome__logo" src={dark ? "/plainsight-splash-dark.svg" : "/plainsight-splash-light.svg"} alt="" width="64" height="64" />
      <h1 id="mobile-welcome-title">Plainsight</h1>
    </div>
  </main>
}
