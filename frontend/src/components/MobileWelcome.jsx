import { useEffect, useState } from 'react'
import './MobileWelcome.css'
const SEEN = 'plainsight.mobileSplash.v2'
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
    }, 4000)
    query.addEventListener('change', resize)
    return () => { window.clearTimeout(timer); query.removeEventListener('change', resize) }
  }, [open])
  if (!open) return children
  return <main className={`mobile-welcome${dark ? ' mobile-welcome--dark' : ''}`} aria-labelledby="mobile-welcome-title">
    <div className="mobile-welcome__top"><span className="mobile-welcome__dot" /> A clearer view of your agreements</div>
    <div className="mobile-welcome__content">
      <img className="mobile-welcome__logo" src="/plainsight-app-icon.svg" alt="" width="128" height="128" />
      <p className="mobile-welcome__eyebrow">WELCOME TO</p>
      <h1 id="mobile-welcome-title">Plainsight</h1>
      <p className="mobile-welcome__intro">Read with clarity.<br />Sign with understanding.</p>
      <p className="mobile-welcome__description">Explore your agreements, spot terms that need attention, and create drafts in one place.</p>
      <div className="mobile-welcome__features"><span>Analyse agreements</span><span>Create drafts</span></div>
    </div>
    <div className="mobile-welcome__bottom">
      <div className="mobile-welcome__status" role="status">Opening Plainsight<span aria-hidden="true">…</span></div>
      <p>AI-assisted review. Your judgement matters.</p>
    </div>
  </main>
}
