// Pointer effects: the panel spotlight, tilt and magnetic pull.
// All of them are skipped for touch screens and for visitors who ask for less motion.
import { useEffect } from 'react'

const SPOTLIGHT = [
  '.lg-glass--host',
  '.card',
  '.member-stat',
  '.stat-card',
  '.member-hero',
  '.agreement-card',
  '.flag-card',
  '.ps-next-feature__visual',
  '.ps-contract-demo',
].join(',')

const finePointer = () =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * One listener for the whole app: the panel under the pointer gets --spot-x/--spot-y.
 * The glow does not jump: it starts where it last rested on that panel (top left the
 * first time), glides toward the pointer and, once it catches up, follows it exactly.
 */
export function useSpotlight() {
  useEffect(() => {
    if (!finePointer()) return
    const resting = new WeakMap() // panel -> where its glow last was
    let panel = null
    let glow = null // { x, y } of the glow on the active panel
    let target = null // the pointer, relative to the active panel
    let locked = false
    let frame = 0
    let then = 0

    const paint = () => {
      panel.style.setProperty('--spot-x', `${glow.x.toFixed(1)}px`)
      panel.style.setProperty('--spot-y', `${glow.y.toFixed(1)}px`)
    }

    const step = now => {
      frame = 0
      if (!panel || !glow || !target) return
      const dt = Math.min(64, now - (then || now))
      then = now
      if (locked) {
        glow = { ...target }
      } else {
        // Ease about 63% of the remaining distance every 140ms, independent of frame rate.
        const ease = 1 - Math.exp(-dt / 140)
        glow = { x: glow.x + (target.x - glow.x) * ease, y: glow.y + (target.y - glow.y) * ease }
        if (Math.hypot(target.x - glow.x, target.y - glow.y) < 1.5) locked = true
      }
      paint()
      resting.set(panel, glow)
      if (!locked) frame = requestAnimationFrame(step)
    }

    const run = () => {
      if (!frame) frame = requestAnimationFrame(step)
    }

    const leave = () => {
      if (panel) panel.removeAttribute('data-spot')
      panel = null
      glow = null
      target = null
    }

    const onMove = event => {
      const next = event.target instanceof Element ? event.target.closest(SPOTLIGHT) : null
      if (next !== panel) {
        leave()
        if (!next) return
        panel = next
        glow = resting.get(next) || { x: 0, y: 0 }
        locked = false
        then = 0
        paint()
        next.setAttribute('data-spot', '')
      }
      const box = panel.getBoundingClientRect()
      target = { x: event.clientX - box.left, y: event.clientY - box.top }
      run()
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      leave()
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])
}

/** Elements matching `selector` inside `rootRef` tilt toward the pointer (strength in degrees). */
export function useTilt(rootRef, selector, strength = 5) {
  useEffect(() => {
    const root = rootRef.current
    if (!root || !finePointer()) return
    const onMove = event => {
      const card = event.target instanceof Element ? event.target.closest(selector) : null
      if (!card || !root.contains(card)) return
      const box = card.getBoundingClientRect()
      const x = (event.clientX - box.left) / box.width - 0.5
      const y = (event.clientY - box.top) / box.height - 0.5
      card.style.setProperty('--tilt-x', `${(-y * strength).toFixed(2)}deg`)
      card.style.setProperty('--tilt-y', `${(x * strength).toFixed(2)}deg`)
      card.setAttribute('data-tilt', '')
    }
    const onOut = event => {
      const card = event.target instanceof Element ? event.target.closest(selector) : null
      if (card && !card.contains(event.relatedTarget)) {
        card.removeAttribute('data-tilt')
        card.style.removeProperty('--tilt-x')
        card.style.removeProperty('--tilt-y')
      }
    }
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerout', onOut)
    return () => {
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerout', onOut)
    }
  }, [rootRef, selector, strength])
}

/** Elements matching `selector` inside `rootRef` lean a few pixels toward the pointer. */
export function useMagnetic(rootRef, selector, pull = 0.22) {
  useEffect(() => {
    const root = rootRef.current
    if (!root || !finePointer()) return
    const onMove = event => {
      const target = event.target instanceof Element ? event.target.closest(selector) : null
      if (!target || !root.contains(target)) return
      const box = target.getBoundingClientRect()
      const x = (event.clientX - box.left - box.width / 2) * pull
      const y = (event.clientY - box.top - box.height / 2) * pull
      target.style.setProperty('--magnet-x', `${x.toFixed(1)}px`)
      target.style.setProperty('--magnet-y', `${y.toFixed(1)}px`)
    }
    const onOut = event => {
      const target = event.target instanceof Element ? event.target.closest(selector) : null
      if (target && !target.contains(event.relatedTarget)) {
        target.style.removeProperty('--magnet-x')
        target.style.removeProperty('--magnet-y')
      }
    }
    root.addEventListener('pointermove', onMove)
    root.addEventListener('pointerout', onOut)
    return () => {
      root.removeEventListener('pointermove', onMove)
      root.removeEventListener('pointerout', onOut)
    }
  }, [rootRef, selector, pull])
}
