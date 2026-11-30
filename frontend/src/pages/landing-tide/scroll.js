// The landing page's scroll engine: one requestAnimationFrame loop advances Lenis, then every
// scroll-driven section reads its own progress and writes styles straight onto its elements.
// Nothing goes through React state while scrolling.
import Lenis from 'lenis'

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))
export const lerp = (a, b, t) => a + (b - a) * t
/** Where v sits between a and b, clamped to 0–1: the unit every beat is written in. */
export const range = (v, a, b) => clamp((v - a) / (b - a))
export const easeOutCubic = t => 1 - (1 - t) ** 3
export const smoothstep = t => t * t * (3 - 2 * t)

/** Progress through a tall section whose child is sticky: 0 at its top, 1 as the child unpins. */
export function pinProgress(el) {
  const rect = el.getBoundingClientRect()
  const vh = window.innerHeight
  return { p: clamp(-rect.top / Math.max(1, rect.height - vh)), rect, vh }
}

const subscribers = new Set()
let lenis = null

/** Start once while the landing page is mounted. Returns a stop function. */
export function startScroll() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Smoothing is the only change to how the page scrolls; reduced motion turns it off.
  if (!reduced) lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 })
  let raf = 0
  const loop = time => {
    lenis?.raf(time)
    subscribers.forEach(fn => fn(time))
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  return () => {
    cancelAnimationFrame(raf)
    lenis?.destroy()
    lenis = null
  }
}

export function onFrame(fn) {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}

/** Runs render(p) for one pinned section, only while it is on screen and its progress moved. */
export function drive(section, render) {
  let last = -1
  return onFrame(() => {
    const { p, rect, vh } = pinProgress(section)
    if (rect.bottom < 0 || rect.top > vh) return
    if (Math.abs(p - last) < 0.00005) return
    last = p
    render(p, rect, vh)
  })
}

/** In-page links glide through Lenis instead of jumping. */
export function scrollToTarget(selector) {
  const target = document.querySelector(selector)
  if (!target) return
  if (lenis) lenis.scrollTo(target, { duration: 1.6, offset: -24 })
  else target.scrollIntoView()
}

/** Marks [data-reveal] elements inside root with .is-in the first time they are seen. */
export function watchReveals(root) {
  const targets = () => root.querySelectorAll('[data-reveal]:not(.is-in)')
  if (!('IntersectionObserver' in window)) {
    targets().forEach(el => el.classList.add('is-in'))
    return () => {}
  }
  const io = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-in')
        io.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -10% 0px' }
  )
  targets().forEach(el => io.observe(el))
  return () => io.disconnect()
}

/** Sizes a one-line wordmark to span its container exactly, by measuring at a probe size. */
export function fitText(el) {
  const parent = el.parentElement
  const PROBE = 100
  const fit = () => {
    el.style.fontSize = `${PROBE}px`
    const cs = getComputedStyle(parent)
    const available = parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    const natural = el.offsetWidth
    if (natural > 0) el.style.fontSize = `${(PROBE * available) / natural}px`
  }
  fit()
  document.fonts?.ready.then(fit)
  const ro = new ResizeObserver(fit)
  ro.observe(parent)
  return () => ro.disconnect()
}
