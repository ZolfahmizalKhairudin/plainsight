import { useTheme } from '../services/theme'
import './NavbarTheme.css'
import './NavbarScroll.css'
import './NavbarMobileBrand.css'
import './NavbarMenu.css'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import SiteDialogs from './SiteDialogs'
import NavigationBehavior from './NavigationBehavior'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { assetUrl } from '../services/api'
import { useAuth } from '../AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate  = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const { mode, theme, setMode } = useTheme()
  const [navHidden, setNavHidden] = useState(false)
  const navRef = useRef(null)

  useEffect(() => {
    let lastY = Math.max(0, window.scrollY)
    let frame = 0
    setNavHidden(false)
    const update = () => {
      frame = 0
      // Clamp iOS rubber-band scrolling at both ends of the document.
      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      const y = Math.min(maxY, Math.max(0, window.scrollY))
      const delta = y - lastY
      if (menuOpen || navRef.current?.contains(document.activeElement) || y < 80) {
        setNavHidden(false)
        lastY = y
      } else if (Math.abs(delta) >= 10) {
        setNavHidden(delta > 0)
        lastY = y
      }
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [menuOpen, location.pathname])
  useEffect(() => { setMenuOpen(false); setNavHidden(false) }, [location.key, location.pathname, location.search])
  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        navRef.current?.querySelector('.navbar__hamburger')?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])
  const isActive = (path) => location.pathname.startsWith(path) ? 'nav-link nav-link--active' : 'nav-link'

  const handleLogout = async () => {
    if (!await psConfirmDialog('Are you sure you want to sign out of Plainsight?')) return
    logout()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <nav ref={navRef} className={`navbar ps-navbar${navHidden ? ' is-scroll-hidden' : ''}`} onFocusCapture={() => setNavHidden(false)}>
      <NavigationBehavior />
      <div className="navbar__inner">
        <Link to="/" className="navbar__logo">
          <img
            src={theme === 'dark' ? '/plainsight-logo-dark.svg' : '/plainsight-logo.svg'}
            alt="" aria-hidden="true" width="36" height="36"
            style={{display:'block',objectFit:'contain',flexShrink:0}}
          />
          <span className="navbar__brand" style={{fontFamily:"'DM Sans', system-ui, sans-serif",fontWeight:600,letterSpacing:'-.6px'}}>Plainsight</span>
        </Link>

        <div className="navbar__links" id="navLinks">
          {user && <>
            <Link to="/" className={location.pathname === '/' ? 'nav-link nav-link--active' : 'nav-link'}>Home</Link>
            {user.is_admin && <Link to="/admin" className={isActive('/admin')}>Admin</Link>}
            <Link to="/analyse" className={isActive('/analyse')}>Analyse</Link>
            <Link to="/agreements" className={isActive('/agreements')}>Create agreement</Link>
            <Link to="/results" className={isActive('/results')}>History</Link>
          </>}
        </div>

        <div className="navbar__actions">
          <label className="btn-icon theme-picker" title={`Display mode: ${mode}`}>
            <select aria-label="Display mode" value={mode} onChange={e=>setMode(e.target.value)}>
              <option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option>
            </select>
            <svg aria-hidden="true" id="themeIcon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              {theme === 'light' ? <>
                <circle cx="12" cy="12" r="5"/>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
              </> : <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>}
            </svg>
          </label>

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

          <button aria-expanded={menuOpen} aria-controls="mobile-navigation" className="btn-icon navbar__hamburger" onClick={() => setMenuOpen(o => !o)} aria-label={menuOpen ? 'Close menu' : 'Open menu'}>
            <svg className="navbar__menu-icon" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
        </div>
      </div>

      <div id="mobile-navigation" aria-hidden={!menuOpen} inert={!menuOpen ? '' : undefined} className={`navbar__mobile ${menuOpen ? 'is-open' : ''}`} onClick={event => { if (event.target.closest('a,button')) setMenuOpen(false) }}>
        <div className="navbar__mobile-clip"><div className="navbar__mobile-content">
        {user ? <>
          <Link to="/" className="nav-link" onClick={() => setMenuOpen(false)}>Home</Link>
          {user.is_admin && <Link to="/admin"   className="nav-link" onClick={() => setMenuOpen(false)}>Admin</Link>}
          <Link to="/analyse" className="nav-link" onClick={() => setMenuOpen(false)}>Analyse</Link>
            <Link to="/agreements" className="nav-link" onClick={() => setMenuOpen(false)}>Create agreement</Link>
          <Link to="/results" className="nav-link" onClick={() => setMenuOpen(false)}>History</Link>
          <button onClick={handleLogout} className="btn btn--ghost btn--sm" style={{width:'100%',marginTop:'8px'}}>Sign out</button>
        </> : <>
          <Link to="/login"  className="nav-link" onClick={() => setMenuOpen(false)}>Sign in</Link>
          <Link to="/signup" className="btn btn--primary" style={{display:'block',textAlign:'center',marginTop:'8px'}} onClick={() => setMenuOpen(false)}>Get started</Link>
        </>}
        </div></div>
      </div>
    <SiteDialogs />
    </nav>
  )
}
