import { useRef, useSyncExternalStore } from 'react'
import { useRefraction } from '@zakisheriff/liquid-glass'

const optics = { kind: 'surface', bezel: 10, thickness: 10, strength: 0.8 }
const preferences = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'

function subscribe(notify) {
  const media = window.matchMedia(preferences)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

function canUseOptics() {
  return typeof ResizeObserver === 'function' && !window.matchMedia(preferences).matches
}

export function useGlassAvailable() {
  return useSyncExternalStore(subscribe, canUseOptics, () => false)
}

export default function useLiquidGlass() {
  const surface = useRef(null)
  const enabled = useGlassAvailable()
  useRefraction(surface, optics, enabled)
  return { ref: surface, className: enabled ? 'ps-glass-surface lg-glass lg-glass--host' : '' }
}
