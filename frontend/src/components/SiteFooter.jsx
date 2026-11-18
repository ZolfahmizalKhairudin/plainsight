import PressButton from './PressButton'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import './SiteFooter.css'

export default function SiteFooter() {
  const { user } = useAuth()
  const goToTop = () => {
    document.querySelector('.navbar a')?.focus({ preventScroll: true })
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' })
  }

  return (
    <>
      <div className="ps-footer-actions">
        <PressButton
          type="button"
          className="ps-footer-actions__top"
          aria-label="Back to top"
          title="Back to top"
          onClick={goToTop}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5m-6 6 6-6 6 6" />
          </svg>
        </PressButton>
      </div>
      <footer className="ps-footer" aria-label="Plainsight footer">
        <img
          className="ps-footer__background"
          src="/plainsight-courtroom-expanded.webp"
          alt=""
          aria-hidden="true"
          width="1448"
          height="1086"
          loading="lazy"
          decoding="async"
        />
        <div className="ps-footer__inner">
          <div className="ps-footer__grid">
            <div className="ps-footer__brand-block">
              <Link to="/" className="ps-footer__brand" aria-label="Plainsight home">
                <img src="/plainsight-footer-logo.svg" alt="" width="32" height="32" />
                <span>Plainsight</span>
              </Link>
              <p>
                A clearer view of your agreements. Review complex wording, spot terms that need attention, and create
                drafts with confidence.
              </p>
              <span className="ps-footer__tag">
                <span aria-hidden="true" /> AI-assisted agreement review
              </span>
            </div>
            <nav className="ps-footer__column" aria-label="Agreement tools">
              <h2>Tools</h2>
              <Link to="/analyse">Analyse an agreement</Link>
              <Link to="/agreements">Create an agreement</Link>
              <Link to="/editor">Improve a document</Link>
              <Link to="/results">History &amp; saved drafts</Link>
            </nav>
            <nav className="ps-footer__column" aria-label="Account links">
              <h2>Your account</h2>
              {user ? (
                <>
                  <Link to="/profile">Profile</Link>
                  <Link to="/settings">Settings</Link>
                </>
              ) : (
                <>
                  <Link to="/login">Sign in</Link>
                  <Link to="/signup">Create an account</Link>
                </>
              )}
              <Link to="/">Home</Link>
            </nav>
            <div className="ps-footer__column ps-footer__about">
              <h2>Made for clarity</h2>
              <p>Understand what you’re agreeing to, one clause at a time.</p>
              <p className="ps-footer__review-note">
                AI findings and generated drafts need your review. They do not replace professional legal advice.
              </p>
            </div>
          </div>
          <div className="ps-footer__bottom">
            <p>Built as a final-year project.</p>
            <p>© {new Date().getFullYear()} Plainsight</p>
          </div>
        </div>
      </footer>
    </>
  )
}
