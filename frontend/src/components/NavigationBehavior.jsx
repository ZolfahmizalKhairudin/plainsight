import { useEffect, useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

function pageTitle(pathname, search) {
  const path = pathname.replace(/\/+$/, '') || '/'
  const pages = {
    '/': 'Home',
    '/login': 'Sign in',
    '/signup': 'Create an account',
    '/forgot-password': 'Forgot password',
    '/verify-email-change': 'Verify email',
    '/analyse': 'Analyse',
    '/editor': 'Improve document',
    '/admin/documents': 'Private documents',
    '/results': 'History',
    '/compare': 'Compare agreements',
    '/profile': 'Profile',
    '/settings': 'Settings',
    '/admin': 'Admin dashboard',
    '/admin/users': 'Admin users',
    '/admin/analyses': 'All analyses',
    '/admin/agreements': 'Saved agreements',
  }
  if (pages[path]) return pages[path]
  if (path === '/agreements') return new URLSearchParams(search).get('draft') ? 'Agreement draft' : 'Create agreement'
  if (/^\/admin\/users\/[^/]+\/edit$/.test(path)) return 'Edit user'
  if (/^\/admin\/analyses\/[^/]+\/chat$/.test(path)) return 'Admin contract chat'
  if (/^\/admin\/analyses\/[^/]+$/.test(path)) return 'Admin analysis report'
  if (/^\/admin\/agreements\/[^/]+$/.test(path)) return 'Admin agreement draft'
  if (/^\/results\/[^/]+\/chat$/.test(path)) return 'Contract chat'
  if (/^\/results\/[^/]+$/.test(path)) return 'Analysis report'
  return 'Page not found'
}

// Mounted once by the shared navbar, inside the existing router.
export default function NavigationBehavior() {
  const location = useLocation()
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])
  useLayoutEffect(() => {
    document.title = `Plainsight | ${pageTitle(location.pathname, location.search)}`
    // Keep deliberate section links such as "Explore Plainsight" working.
    if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.key, location.pathname, location.search, location.hash])
  return null
}
