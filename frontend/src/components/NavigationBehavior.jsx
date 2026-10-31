import { useEffect, useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Mounted once by the shared navbar, inside the existing router.
export default function NavigationBehavior() {
  const location = useLocation()
  useEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => { window.history.scrollRestoration = previous }
  }, [])
  useLayoutEffect(() => {
    // Keep deliberate section links such as "Explore Plainsight" working.
    if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [location.key, location.pathname, location.search, location.hash])
  return null
}
