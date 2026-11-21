import PressButton, { PressLink } from './PressButton'
import { useTheme } from '../services/theme'
import ThemePicker from './ThemePicker'
import FontSizeButton from './FontSizeButton'
import './NavbarScroll.css'
import './NavbarMobileBrand.css'
import './NavbarMenu.css'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import SiteDialogs from './SiteDialogs'
import NavigationBehavior from './NavigationBehavior'
import SelectionRail from './SelectionRail'
import { GlassAction } from './GlassControls'
import useLiquidGlass from '../services/useLiquidGlass'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { assetUrl } from '../services/api'
import { useAuth } from '../AuthContext'
import { OPEN_COMMANDS, commandKeyLabel } from './CommandPalette'

export default function Navbar() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const { theme } = useTheme()
  const [navHidden, setNavHidden] = useState(false)
  const navRef = useRef(null)
  const glass = useLiquidGlass()

  useEffect(() => {
    let lastY = Math.max(0, window.scrollY)
    let frame = 0
    setNavHidden(false)
    const update = () => {
      frame = 0
      // Clamp iOS rubber-band scrolling at both ends of the document.
      const scrollRoot = document.scrollingElement ?? document.documentElement
      const maxY = Math.max(0, scrollRoot.scrollHeight - window.innerHeight)
      const y = Math.min(maxY, Math.max(0, window.scrollY))
      const delta = y - lastY
      // A clicked link can keep focus after navigation. Only a visible focus ring should hold the bar open.
      const hasVisibleFocus = navRef.current?.querySelector(':focus-visible')
      if (menuOpen || hasVisibleFocus || y < 80) {
        setNavHidden(false)
        lastY = y
      } else if (Math.abs(delta) >= 10) {
        setNavHidden(delta > 0)
        lastY = y
      }
    }
    // Changing the text size reflows the page and the browser shifts the scroll position.
    // That is not the user scrolling, so keep the bar open and measure again from there.
    let layoutShiftUntil = 0
    const onScroll = () => {
      if (performance.now() < layoutShiftUntil) {
        lastY = Math.max(0, window.scrollY)
        return
      }
      if (!frame) frame = requestAnimationFrame(update)
    }
    const onTextSize = new MutationObserver(() => {
      layoutShiftUntil = performance.now() + 600
      setNavHidden(false)
      requestAnimationFrame(() => {
        lastY = Math.max(0, window.scrollY)
      })
    })
    onTextSize.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text-size'] })
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      onTextSize.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [menuOpen, location.pathname])
  useEffect(() => {
    setMenuOpen(false)
    setNavHidden(false)
  }, [location.key, location.pathname, location.search])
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
  const isActive = path =>
    location.pathname.startsWith(path) || (path === '/analyse' && location.pathname.startsWith('/editor'))
      ? 'nav-link nav-link--active'
      : 'nav-link'

  const handleLogout = async () => {
    if (!(await psConfirmDialog('Are you sure you want to sign out of Plainsight?'))) return
    signOut()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <nav
      ref={navRef}
      className={`navbar ps-navbar${navHidden ? ' is-scroll-hidden' : ''}`}
      onFocusCapture={() => setNavHidden(false)}
    >
      <NavigationBehavior />
      <div ref={glass.ref} className={`navbar__inner ${glass.className}`}>
        <Link to="/" className="navbar__logo" aria-label="Plainsight">
          <img
            className="navbar__logo-image"
            src={theme === 'dark' ? '/plainsight-logo-dark.svg' : '/plainsight-logo.svg'}
            alt=""
            aria-hidden="true"
            width="36"
            height="36"
          />
          <span className="navbar__brand">Plainsight</span>
        </Link>

        <SelectionRail className="navbar__links" id="navLinks" dragItems="a[href]" activeSelector=".nav-link--active">
          {user && (
            <>
              <PressLink to="/" className={location.pathname === '/' ? 'nav-link nav-link--active' : 'nav-link'}>
                Home
              </PressLink>
              <PressLink to="/analyse" className={isActive('/analyse')}>
                Analyse
              </PressLink>
              <PressLink to="/agreements" className={isActive('/agreements')}>
                Create agreement
              </PressLink>
              <PressLink to="/results" className={isActive('/results')}>
                History
              </PressLink>
            </>
          )}
        </SelectionRail>

        <div className="navbar__actions">
          {user?.is_admin && (
            <PressLink
              to="/admin"
              className="navbar-admin"
              aria-label="Admin console"
              title="Admin console"
              aria-current={location.pathname.startsWith('/admin') ? 'page' : undefined}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6zm-3 9 2 2 4-4" />
              </svg>
              <span className="navbar-admin__label">Admin</span>
            </PressLink>
          )}
          <PressButton
            type="button"
            className="navbar-search"
            aria-label="Search pages, settings and recent work"
            aria-keyshortcuts="Control+K Meta+K"
            onClick={() => window.dispatchEvent(new Event(OPEN_COMMANDS))}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
              <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="navbar-search__label">Search</span>
            <span className="navbar-search__keys" aria-hidden="true">
              <kbd className="ps-kbd">{commandKeyLabel()}</kbd>
              <kbd className="ps-kbd">K</kbd>
            </span>
          </PressButton>
          <FontSizeButton />
          <ThemePicker />

          {user ? (
            <>
              <PressLink to="/profile" className="navbar__avatar" title={user.name}>
                {user.avatar ? (
                  <img className="navbar__avatar-image" src={assetUrl(user.avatar)} alt="avatar" />
                ) : (
                  user.name.substring(0, 2).toUpperCase()
                )}
              </PressLink>
              <GlassAction onClick={handleLogout} size="sm" className="btn btn--ghost btn--sm hide-on-mobile">
                Sign out
              </GlassAction>
            </>
          ) : (
            <SelectionRail
              className="navbar__guest-actions hide-on-mobile"
              activeSelector='[aria-current="page"]'
              dragAxis="none"
              role="group"
              aria-label="Account navigation"
            >
              <PressLink
                to="/login"
                className="btn btn--ghost btn--sm"
                aria-current={location.pathname === '/login' ? 'page' : undefined}
              >
                Sign in
              </PressLink>
              <PressLink
                to="/signup"
                className="btn btn--primary btn--sm"
                aria-current={location.pathname === '/signup' ? 'page' : undefined}
              >
                Get started
              </PressLink>
            </SelectionRail>
          )}

          <PressButton
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            className="btn-icon navbar__hamburger"
            onClick={() => setMenuOpen(o => !o)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            <svg
              className="navbar__menu-icon"
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </PressButton>
        </div>
      </div>

      <div
        id="mobile-navigation"
        aria-hidden={!menuOpen}
        inert={!menuOpen ? '' : undefined}
        className={`navbar__mobile ${menuOpen ? 'is-open' : ''}`}
        onClick={event => {
          if (event.target.closest('a,button')) setMenuOpen(false)
        }}
      >
        <div className="navbar__mobile-clip">
          <SelectionRail
            className="navbar__mobile-content"
            dragAxis="block"
            dragItems="a[href]"
            activeSelector=".nav-link--active"
          >
            {user ? (
              <>
                <PressLink
                  to="/"
                  className={location.pathname === '/' ? 'nav-link nav-link--active' : 'nav-link'}
                  onClick={() => setMenuOpen(false)}
                >
                  Home
                </PressLink>
                <PressLink to="/analyse" className={isActive('/analyse')} onClick={() => setMenuOpen(false)}>
                  Analyse
                </PressLink>
                <PressLink to="/agreements" className={isActive('/agreements')} onClick={() => setMenuOpen(false)}>
                  Create agreement
                </PressLink>
                <PressLink to="/results" className={isActive('/results')} onClick={() => setMenuOpen(false)}>
                  History
                </PressLink>
                {user.is_admin && (
                  <PressLink
                    to="/admin"
                    className={`${isActive('/admin')} navbar__mobile-admin`}
                    onClick={() => setMenuOpen(false)}
                  >
                    Admin console
                  </PressLink>
                )}
                <GlassAction onClick={handleLogout} size="sm" className="btn btn--ghost btn--sm navbar__mobile-action">
                  Sign out
                </GlassAction>
              </>
            ) : (
              <>
                <PressLink to="/login" className={isActive('/login')} onClick={() => setMenuOpen(false)}>
                  Sign in
                </PressLink>
                <PressLink
                  to="/signup"
                  className="btn btn--primary navbar__mobile-cta"
                  onClick={() => setMenuOpen(false)}
                >
                  Get started
                </PressLink>
              </>
            )}
          </SelectionRail>
        </div>
      </div>
      <SiteDialogs />
    </nav>
  )
}
