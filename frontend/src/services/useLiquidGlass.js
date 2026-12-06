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
// Building a refraction map is pixel-by-pixel work on the main thread (1 to 2 s on a mid-range
// phone). Large surfaces (navbar, hero) only build it on full-quality devices; on phones and weak
// devices they keep the CSS frost and tint. Small lenses (slider pills) wait until the page has
// loaded and the browser is idle, so the work never competes with the first paint or first tap.
let settled = false
let economy = false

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

const canBend = () => settled && !economy && canUseOptics()
const canBendSurface = () => !economy && canUseOptics()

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
  economy = constrainedDevice()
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

/** For small lenses: true once glass may bend and the page has finished loading. */
export function useGlassBending() {
  return useSyncExternalStore(subscribe, canBend, () => false)
}

/** For large surfaces: true when the device can afford to build their refraction maps. */
export function useGlassSurfaceBending() {
  return useSyncExternalStore(subscribe, canBendSurface, () => false)
}

export default function useLiquidGlass() {
  const surface = useRef(null)
  const enabled = useGlassAvailable()
  useRefraction(surface, optics, useGlassSurfaceBending())
  return { ref: surface, className: enabled ? 'ps-glass-surface lg-glass lg-glass--host' : '' }
}
