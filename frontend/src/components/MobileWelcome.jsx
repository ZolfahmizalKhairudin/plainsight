import { useEffect, useState } from 'react'
import './MobileWelcome.css'
const SEEN = 'plainsight.mobileWelcome.v1'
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
    query.addEventListener('change', resize)
    return () => query.removeEventListener('change', resize)
  }, [open])
  if (!open) return children
  const enter = () => {
    try { sessionStorage.setItem(SEEN, '1') } catch { /* Continue even without browser storage. */ }
    setOpen(false)
  }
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
      <button type="button" className="mobile-welcome__continue" onClick={enter}>Continue <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg></button>
      <p>AI-assisted review. Your judgement matters.</p>
    </div>
  </main>
}
