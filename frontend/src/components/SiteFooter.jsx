import { Link, useLocation } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { useAuth } from '../AuthContext'
import './SiteFooter.css'

export default function SiteFooter() {
  const { user } = useAuth()
  const location = useLocation()
  const homePending = useRef(false)
  useEffect(() => {
    if (homePending.current && location.pathname === '/') {
      homePending.current = false
      window.scrollTo({top:0, left:0, behavior:'instant'})
    }
  }, [location.pathname, location.key])
  const goHome = event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (location.pathname === '/') {
      window.scrollTo({top:0, left:0, behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
    } else homePending.current = true
  }
  return <footer className="ps-footer" aria-label="Plainsight footer">
    <div className="ps-footer__inner">
      <div className="ps-footer__grid">
        <div className="ps-footer__brand-block">
          <Link to="/" onClick={goHome} className="ps-footer__brand" aria-label="Plainsight home">
            <img src="/plainsight-footer-logo.svg" alt="" width="32" height="32" />
            <span>Plainsight</span>
          </Link>
          <p>A clearer view of your agreements. Review complex wording, spot terms that need attention, and create drafts with confidence.</p>
          <span className="ps-footer__tag"><span aria-hidden="true" /> AI-assisted agreement review</span>
        </div>
        <nav className="ps-footer__column" aria-label="Agreement tools">
          <h2>Tools</h2>
          <Link to="/analyse">Analyse an agreement</Link>
          <Link to="/agreements">Create an agreement</Link>
          <Link to="/results">History &amp; saved drafts</Link>
        </nav>
        <nav className="ps-footer__column" aria-label="Account links">
          <h2>Your account</h2>
          {user ? <><Link to="/profile">Profile</Link><Link to="/settings">Settings</Link></> : <><Link to="/login">Sign in</Link><Link to="/signup">Create an account</Link></>}
          <Link to="/" onClick={goHome}>Home</Link>
        </nav>
        <div className="ps-footer__column ps-footer__about">
          <h2>Made for clarity</h2>
          <p>Understand what you’re agreeing to, one clause at a time.</p>
          <p className="ps-footer__review-note">AI findings and generated drafts need your review. They do not replace professional legal advice.</p>
        </div>
      </div>
      <div className="ps-footer__bottom"><p>Built as a final-year project.</p><p>© {new Date().getFullYear()} Plainsight</p></div>
    </div>
    <div className="ps-footer__artwork" aria-hidden="true"><img className="ps-footer__scene" src="/plainsight-courtroom-footer.png" alt="" width="2048" height="683" loading="lazy" /></div>
  </footer>
}
