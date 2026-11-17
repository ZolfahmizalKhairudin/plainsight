import { useRef, useSyncExternalStore } from 'react'
import { useRefraction } from '@zakisheriff/liquid-glass'

const optics = { kind: 'surface', bezel: 10, thickness: 10, strength: 0.8 }
const preferences = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'
const compact = window.matchMedia('(any-pointer: coarse)')
const accessibility = window.matchMedia(preferences)
const listeners = new Set()
let watching = false

function constrainedDevice() {
  return compact.matches || navigator.connection?.saveData === true
    || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
    || (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)
}

function canUseOptics() {
  return typeof ResizeObserver === 'function' && !accessibility.matches && !constrainedDevice()
}

function publish() {
  document.documentElement.dataset.glassPerformance = constrainedDevice() ? 'economy' : 'full'
  listeners.forEach(notify => notify())
}

function subscribe(notify) {
  listeners.add(notify)
  if (!watching) {
    compact.addEventListener('change', publish)
    accessibility.addEventListener('change', publish)
    navigator.connection?.addEventListener('change', publish)
    watching = true
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) {
      compact.removeEventListener('change', publish)
      accessibility.removeEventListener('change', publish)
      navigator.connection?.removeEventListener('change', publish)
      watching = false
    }
  }
}

publish()

export function useGlassAvailable() {
  return useSyncExternalStore(subscribe, canUseOptics, () => false)
}

export default function useLiquidGlass() {
  const surface = useRef(null)
  const enabled = useGlassAvailable()
  useRefraction(surface, optics, enabled)
  return { ref: surface, className: enabled ? 'ps-glass-surface lg-glass lg-glass--host' : '' }
}
