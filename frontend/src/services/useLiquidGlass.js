import { useRef, useSyncExternalStore } from 'react'
import { setGlassQuality, useRefraction } from '@zakisheriff/liquid-glass'

// Liquid glass: surfaces bend the page behind them at their rim.
// Off for people who ask for less transparency, more contrast or forced colours.
// On phones and weak devices the glass keeps its frost and rim, and bends only while held:
// the library also pauses bending while the page scrolls and drops quality if frames are missed.
const optics = { kind: 'surface', bezel: 14, thickness: 18, strength: 1.1, dispersion: 0.35 }
const preferences = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'
const coarse = window.matchMedia('(any-pointer: coarse)')
const accessibility = window.matchMedia(preferences)
const listeners = new Set()
let watching = false

function constrainedDevice() {
  return (
    coarse.matches ||
    navigator.connection?.saveData === true ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)
  )
}

function canUseOptics() {
  return typeof ResizeObserver === 'function' && !accessibility.matches
}

function publish() {
  const economy = constrainedDevice()
  document.documentElement.dataset.glassPerformance = economy ? 'economy' : 'full'
  setGlassQuality(economy ? 'low' : 'auto')
  listeners.forEach(notify => notify())
}

function subscribe(notify) {
  listeners.add(notify)
  if (!watching) {
    coarse.addEventListener('change', publish)
    accessibility.addEventListener('change', publish)
    navigator.connection?.addEventListener?.('change', publish)
    watching = true
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) {
      coarse.removeEventListener('change', publish)
      accessibility.removeEventListener('change', publish)
      navigator.connection?.removeEventListener?.('change', publish)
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
