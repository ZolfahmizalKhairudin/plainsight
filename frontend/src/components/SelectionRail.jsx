import { forwardRef, useCallback, useLayoutEffect, useRef } from 'react'
import { useRefraction } from '@zakisheriff/liquid-glass'
import { useGlassAvailable } from '../services/useLiquidGlass'

// While held, the selection becomes a thick glass droplet that magnifies what it passes over.
const lens = { kind: 'lens', bezel: 10, thickness: 20, zoom: 1.4, dispersion: 0.6, strength: 1.2 }

function showSelection(rail, item) {
  rail.dataset.ready = String(Boolean(item && rail.offsetWidth))
  if (!item || !rail.offsetWidth) return
  rail.style.setProperty('--rail-x', `${item.offsetLeft}px`)
  rail.style.setProperty('--rail-y', `${item.offsetTop}px`)
  rail.style.setProperty('--rail-w', `${item.offsetWidth}px`)
  rail.style.setProperty('--rail-h', `${item.offsetHeight}px`)
}

// Past an end the pill follows the pointer with growing resistance, up to about 24px.
const rubber = over => Math.sign(over) * 24 * (1 - Math.exp(-Math.abs(over) / 60))

function followPointer(rail, gesture, distance) {
  const { stops, originCenter } = gesture
  const raw = originCenter + distance
  const center = Math.max(stops[0].center, Math.min(stops.at(-1).center, raw))
  const stretch = rubber(raw - center)
  const upper = stops.findIndex(stop => stop.center >= center)
  const right = stops[Math.max(0, upper)]
  const left = stops[Math.max(0, upper - 1)]
  const fraction = right.center === left.center ? 0 : (center - left.center) / (right.center - left.center)
  const mix = key => left[key] + (right[key] - left[key]) * fraction
  rail.dataset.ready = 'true'
  rail.style.setProperty('--rail-x', `${mix('x') + (gesture.vertical ? 0 : stretch)}px`)
  rail.style.setProperty('--rail-y', `${mix('y') + (gesture.vertical ? stretch : 0)}px`)
  rail.style.setProperty('--rail-w', `${mix('width')}px`)
  rail.style.setProperty('--rail-h', `${mix('height')}px`)
  gesture.hovered = fraction < 0.5 ? left.item : right.item
}

function nearestItem(rail, items, event) {
  const box = rail.getBoundingClientRect()
  const x = event.clientX - box.left - rail.clientLeft + rail.scrollLeft
  const y = event.clientY - box.top - rail.clientTop + rail.scrollTop
  let nearest
  let best = Infinity
  for (const item of items) {
    const dx = Math.max(item.offsetLeft - x, x - item.offsetLeft - item.offsetWidth, 0)
    const dy = Math.max(item.offsetTop - y, y - item.offsetTop - item.offsetHeight, 0)
    const distance = dx * dx + dy * dy
    if (distance < best) {
      nearest = item
      best = distance
    }
  }
  return nearest
}

const SelectionRail = forwardRef(function SelectionRail(
  {
    children,
    className = '',
    activeSelector = '[aria-pressed="true"]',
    dragAxis = 'inline',
    dragItems = 'button, a[href]',
    ...props
  },
  forwardedRef
) {
  const root = useRef(null)
  const glider = useRef(null)
  const pointer = useRef(null)
  const suppressClick = useRef(false)
  const shown = useRef(null) // the item the glider currently sits on
  const dragEnabled = dragAxis !== 'none'
  const glass = useGlassAvailable() && dragEnabled
  useRefraction(glider, lens, glass)

  const attach = useCallback(
    node => {
      root.current = node
      if (typeof forwardedRef === 'function') forwardedRef(node)
      else if (forwardedRef) forwardedRef.current = node
    },
    [forwardedRef]
  )

  useLayoutEffect(() => {
    const rail = root.current
    const measure = () => {
      if (dragAxis === 'block') rail.toggleAttribute('data-rail-scrollable', rail.scrollHeight > rail.clientHeight)
      if (!pointer.current?.dragging) showSelection(rail, rail.querySelector(activeSelector))
    }
    measure()
    if (!('ResizeObserver' in window)) {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    const observeControls = () => {
      observer.disconnect()
      observer.observe(rail)
      Array.from(rail.children)
        .filter(child => child !== glider.current)
        .forEach(child => observer.observe(child))
      measure()
    }
    observeControls()
    const childrenObserver = new MutationObserver(observeControls)
    childrenObserver.observe(rail, { childList: true })
    return () => {
      observer.disconnect()
      childrenObserver.disconnect()
    }
  }, [activeSelector, dragAxis])

  // After any render, move the glider only when the selected item changed. Size and
  // position changes of the same item are already caught by the observers above, so
  // ordinary re-renders (typing in a form, for example) no longer force a layout read.
  useLayoutEffect(() => {
    const item = root.current.querySelector(activeSelector)
    if (item === shown.current || pointer.current?.dragging) return
    shown.current = item
    showSelection(root.current, item)
  })

  const start = event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.ps-press__glass')) return
    suppressClick.current = false
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    pointer.current = null
    const rail = event.currentTarget
    const items = Array.from(rail.children).filter(
      node => node.matches(dragItems) && !node.matches(':disabled,[aria-disabled="true"]') && node.offsetWidth
    )
    if (items.length < 2) return
    const control = event.target.closest('button, a[href]')
    if (control && !items.includes(control)) return
    const active = rail.querySelector(activeSelector)
    const origin = items.includes(active) ? active : (control ?? nearestItem(rail, items, event))
    const vertical = dragAxis === 'block'
    const stops = items
      .map(item => ({
        item,
        x: item.offsetLeft,
        y: item.offsetTop,
        width: item.offsetWidth,
        height: item.offsetHeight,
        center: vertical ? item.offsetTop + item.offsetHeight / 2 : item.offsetLeft + item.offsetWidth / 2,
      }))
      .sort((left, right) => left.center - right.center)
    const originCenter = vertical
      ? origin.offsetTop + origin.offsetHeight / 2
      : origin.offsetLeft + origin.offsetWidth / 2
    rail.dataset.lensHeld = ''
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      items,
      origin,
      stops,
      originCenter,
      vertical,
      hovered: origin,
      dragging: false,
    }
  }

  const move = event => {
    const gesture = pointer.current
    if (!gesture || event.pointerId !== gesture.id) return
    const rail = event.currentTarget
    const dx = event.clientX - gesture.x
    const dy = event.clientY - gesture.y
    if (!gesture.dragging) {
      const vertical = dragAxis === 'block'
      const along = Math.abs(vertical ? dy : dx)
      const across = Math.abs(vertical ? dx : dy)
      if (across > 7 && across > along) {
        pointer.current = null
        delete rail.dataset.lensHeld
        return
      }
      if (along < 7) return
      gesture.dragging = true
      rail.dataset.dragging = ''
      rail.setPointerCapture(event.pointerId)
    }

    followPointer(rail, gesture, dragAxis === 'block' ? dy : dx)
  }

  const finish = (event, commit) => {
    const gesture = pointer.current
    if (!gesture || event.pointerId !== gesture.id) return
    pointer.current = null
    const rail = event.currentTarget
    delete rail.dataset.lensHeld
    if (!gesture.dragging) return
    suppressClick.current = true
    delete rail.dataset.dragging
    const active = rail.querySelector(activeSelector)
    // Releasing anywhere, even outside the rail, picks the option the highlight is closest to.
    // Only a cancelled gesture (e.g. the browser taking over to scroll) snaps back.
    if (commit)
      followPointer(rail, gesture, dragAxis === 'block' ? event.clientY - gesture.y : event.clientX - gesture.x)
    const target = commit ? gesture.hovered : null
    shown.current = target || active
    showSelection(rail, shown.current)
    if (target && target !== active) {
      target.focus({ preventScroll: true })
      target.click()
    }
  }

  const dragEvents = dragEnabled
    ? {
        onDragStartCapture: event => {
          if (event.target.closest(dragItems)) event.preventDefault()
        },
        onPointerDownCapture: start,
        onPointerMoveCapture: move,
        onPointerUpCapture: event => finish(event, true),
        onPointerCancelCapture: event => finish(event, false),
        onLostPointerCapture: event => {
          if (event.target === event.currentTarget) finish(event, false)
        },
        // Let touch-action arbitrate scrolling and dragging before the button's press engine.
        onTouchMoveCapture: event => {
          if (event.target.closest(dragItems)) event.stopPropagation()
        },
        onClickCapture: event => {
          if (event.detail && suppressClick.current) {
            suppressClick.current = false
            event.preventDefault()
            event.stopPropagation()
          }
        },
      }
    : {}

  return (
    <div
      ref={attach}
      className={`ps-selection-rail ${className}`}
      data-rail-axis={dragEnabled ? dragAxis : undefined}
      {...props}
      {...dragEvents}
    >
      <span ref={glider} className={`ps-selection-rail__glider${glass ? ' lg-glass' : ''}`} aria-hidden="true" />
      {children}
    </div>
  )
})
export default SelectionRail
