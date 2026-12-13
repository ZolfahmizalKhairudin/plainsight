import BackToTop from './BackToTop'
import { Link } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import './SiteFooter.css'

export default function SiteFooter() {
  const { user } = useAuth()
  return (
    <>
      <BackToTop />
      <footer className="ps-footer ps-footer--slim" aria-label="Plainsight footer">
        <div className="ps-footer__inner">
          <Link to="/" className="ps-footer__brand" aria-label="Plainsight home">
            <img src="/plainsight-icon-v5-dark.svg" alt="" width="24" height="24" />
            <span>Plainsight</span>
          </Link>
          <nav className="ps-footer__links" aria-label="Footer">
            <Link to="/analyse">Analyse an agreement</Link>
            <Link to="/agreements">Create an agreement</Link>
            <Link to="/editor">Improve a document</Link>
            {user ? <Link to="/results">History</Link> : <Link to="/login">Sign in</Link>}
          </nav>
          <p className="ps-footer__note">
            AI findings and drafts need your review. They do not replace legal advice. © {new Date().getFullYear()}{' '}
            Plainsight, a final-year project.
          </p>
        </div>
      </footer>
    </>
  )
}
