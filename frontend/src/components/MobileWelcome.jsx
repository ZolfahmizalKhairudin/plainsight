import { useEffect, useState } from 'react'
import './MobileWelcome.css'
const SEEN = 'plainsight.mobileSplash.v4'
function shouldWelcome() {
  if (!window.matchMedia('(max-width: 767px)').matches || window.location.pathname !== '/') return false
  try { return !sessionStorage.getItem(SEEN) } catch { return true }
}
export default function MobileWelcome({ children }) {
  const [open, setOpen] = useState(shouldWelcome)
  const [dark] = useState(() => localStorage.getItem('theme') === 'dark')
  useEffect(() => {
    if (!open) return
    const query = window.matchMedia('(max-width: 767px)')
    const resize = () => { if (!query.matches) setOpen(false) }
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(SEEN, '1') } catch { /* Continue without storage. */ }
      setOpen(false)
    }, 3000)
    query.addEventListener('change', resize)
    return () => { window.clearTimeout(timer); query.removeEventListener('change', resize) }
  }, [open])
  if (!open) return children
  return <main className={`mobile-welcome${dark ? ' mobile-welcome--dark' : ''}`} aria-labelledby="mobile-welcome-title">
    <div className="mobile-welcome__content">
      <img className="mobile-welcome__logo" src={dark ? "/plainsight-splash-dark.svg" : "/plainsight-splash-light.svg"} alt="" width="64" height="64" />
      <h1 id="mobile-welcome-title">Plainsight</h1>
    </div>
  </main>
}
