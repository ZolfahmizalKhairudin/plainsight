import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import SiteDialogs from './SiteDialogs'
import { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { assetUrl } from '../services/api'
import { useAuth } from '../AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate  = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'light' ? 'dark' : 'light')
  const isActive = (path) => location.pathname.startsWith(path) ? 'nav-link nav-link--active' : 'nav-link'

  const handleLogout = async () => {
    if (!await psConfirmDialog('Are you sure you want to sign out of Plainsight?')) return
    logout()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <nav className="navbar">
      <div className="navbar__inner">
        <Link to="/" className="navbar__logo">
          <svg viewBox="0 0 28 28" width="26" height="26" fill="none">
            <rect width="28" height="28" rx="7" fill="var(--accent)" />
            <path d="M8 8h8a4 4 0 0 1 0 8H8V8z" fill="#fff" opacity=".9" />
            <path d="M8 16h10" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M8 20h7" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="navbar__brand">Plainsight</span>
        </Link>

        <div className="navbar__links" id="navLinks">
          {user && <>
            {user.is_admin && <Link to="/admin" className={isActive('/admin')}>Admin</Link>}
            <Link to="/analyse" className={isActive('/analyse')}>Analyse</Link>
            <Link to="/agreements" className={isActive('/agreements')}>Create agreement</Link>
            <Link to="/results" className={isActive('/results')}>History</Link>
          </>}
        </div>

        <div className="navbar__actions">
          <button className="btn-icon" onClick={toggleTheme} aria-label="Toggle theme">
            <svg id="themeIcon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              {theme === 'light' ? <>
                <circle cx="12" cy="12" r="5"/>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
              </> : <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>}
            </svg>
          </button>

          {user ? <>
            <Link to="/profile" className="navbar__avatar" title={user.name} style={{textDecoration:'none'}}>
              {user.avatar
                ? <img src={assetUrl(user.avatar)} alt="avatar" style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:'50%'}} />
                : user.name.substring(0, 2).toUpperCase()}
            </Link>
            <button onClick={handleLogout} className="btn btn--ghost btn--sm hide-on-mobile">Sign out</button>
          </> : <>
            <Link to="/login"  className="btn btn--ghost btn--sm">Sign in</Link>
            <Link to="/signup" className="btn btn--primary btn--sm">Get started</Link>
          </>}

          <button className="btn-icon navbar__hamburger" onClick={() => setMenuOpen(o => !o)} aria-label="Menu">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
        </div>
      </div>

      <div className={`navbar__mobile ${menuOpen ? 'is-open' : ''}`}>
        {user ? <>
          {user.is_admin && <Link to="/admin"   className="nav-link" onClick={() => setMenuOpen(false)}>Admin</Link>}
          <Link to="/analyse" className="nav-link" onClick={() => setMenuOpen(false)}>Analyse</Link>
            <Link to="/agreements" className="nav-link" onClick={() => setMenuOpen(false)}>Create agreement</Link>
          <Link to="/results" className="nav-link" onClick={() => setMenuOpen(false)}>History</Link>
          <button onClick={handleLogout} className="btn btn--ghost btn--sm" style={{width:'100%',marginTop:'8px'}}>Sign out</button>
        </> : <>
          <Link to="/login"  className="nav-link" onClick={() => setMenuOpen(false)}>Sign in</Link>
          <Link to="/signup" className="btn btn--primary" style={{display:'block',textAlign:'center',marginTop:'8px'}} onClick={() => setMenuOpen(false)}>Get started</Link>
        </>}
      </div>
    <SiteDialogs />
    </nav>
  )
}
