import { useRef, useSyncExternalStore } from 'react'
import { setGlassQuality, useRefraction } from '@zakisheriff/liquid-glass'

// Liquid glass: surfaces bend the page behind them at their rim, on every device.
// Off only for people who ask their system for less transparency, more contrast or forced colours.
const optics = { kind: 'surface', bezel: 14, thickness: 18, strength: 1.1, dispersion: 0.35 }
const preferences = '(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)'
const accessibility = window.matchMedia(preferences)
const listeners = new Set()
let watching = false
// Small lenses (slider pills) wait until the page has loaded and the browser is idle,
// so building their refraction maps never competes with the first paint or first tap.
let settled = false

function canUseOptics() {
  return typeof ResizeObserver === 'function' && !accessibility.matches
}

const canBend = () => settled && canUseOptics()

function settle() {
  settled = true
  listeners.forEach(notify => notify())
}

function whenIdle(run) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 2500 })
  else window.setTimeout(run, 1200)
}

if (document.readyState === 'complete') whenIdle(settle)
else window.addEventListener('load', () => whenIdle(settle), { once: true })

function publish() {
  listeners.forEach(notify => notify())
}

function subscribe(notify) {
  listeners.add(notify)
  if (!watching) {
    accessibility.addEventListener('change', publish)
    watching = true
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) {
      accessibility.removeEventListener('change', publish)
      watching = false
    }
  }
}

document.documentElement.dataset.glassPerformance = 'full'
setGlassQuality('auto')

export function useGlassAvailable() {
  return useSyncExternalStore(subscribe, canUseOptics, () => false)
}

/** For small lenses: true once glass may bend and the page has finished loading. */
export function useGlassBending() {
  return useSyncExternalStore(subscribe, canBend, () => false)
}

/** For large surfaces: true whenever glass is available. */
export function useGlassSurfaceBending() {
  return useSyncExternalStore(subscribe, canUseOptics, () => false)
}

export default function useLiquidGlass() {
  const surface = useRef(null)
  const enabled = useGlassAvailable()
  useRefraction(surface, optics, useGlassSurfaceBending())
  return { ref: surface, className: enabled ? 'ps-glass-surface lg-glass lg-glass--host' : '' }
}
