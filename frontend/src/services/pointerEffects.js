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

/** One listener for the whole app: the panel under the pointer gets --spot-x/--spot-y. */
export function useSpotlight() {
  useEffect(() => {
    if (!finePointer()) return
    let frame = 0
    let last = null
    const onMove = event => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const panel = event.target instanceof Element ? event.target.closest(SPOTLIGHT) : null
        if (last && last !== panel) last.removeAttribute('data-spot')
        last = panel
        if (!panel) return
        const box = panel.getBoundingClientRect()
        panel.style.setProperty('--spot-x', `${event.clientX - box.left}px`)
        panel.style.setProperty('--spot-y', `${event.clientY - box.top}px`)
        panel.setAttribute('data-spot', '')
      })
    }
    const onLeave = () => last?.removeAttribute('data-spot')
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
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
