import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useRefraction } from '@zakisheriff/liquid-glass'
import { useGlassAvailable, useGlassBending } from '../services/useLiquidGlass'

// While held, the selection becomes a thick glass droplet that magnifies what it passes over.
const lens = { kind: 'lens', bezel: 10, thickness: 20, zoom: 1.4, dispersion: 0.6, strength: 1.2 }

// Concentric corners: the selection's radius is the rail's own corner minus the gap between
// them, so the two curves stay parallel. The gap is measured on the cross axis (top/bottom for a
// row, left/right for a column) from the rail's outer edge, border included.
const railCorners = new WeakMap() // read once per resting placement, not on every drag frame

function concentricRadius(rail, box, vertical, fresh) {
  if (fresh || !railCorners.has(rail)) {
    const corner = parseFloat(getComputedStyle(rail).borderTopLeftRadius) || 0
    railCorners.set(rail, Math.min(corner, rail.offsetWidth / 2, rail.offsetHeight / 2))
  }
  const outer = railCorners.get(rail)
  const [start, size, border, inner] = vertical
    ? [box.x, box.width, rail.clientLeft, rail.clientWidth]
    : [box.y, box.height, rail.clientTop, rail.clientHeight]
  const gap = border + Math.max(0, Math.min(start, inner - start - size))
  return Math.min(Math.max(0, outer - gap), Math.min(box.width, box.height) / 2)
}

function placeGlider(rail, box, vertical, fresh = false) {
  rail.style.setProperty('--rail-x', `${box.x}px`)
  rail.style.setProperty('--rail-y', `${box.y}px`)
  rail.style.setProperty('--rail-w', `${box.width}px`)
  rail.style.setProperty('--rail-h', `${box.height}px`)
  const glider = rail.querySelector(':scope > .ps-selection-rail__glider')
  if (!glider) return
  const radius = concentricRadius(rail, box, vertical, fresh)
  // A rail without a corner of its own is only a layout box (the mobile menu, for one): there is
  // no curve to follow, so the stylesheet's radius stays. Otherwise the inline, important value
  // wins over the older per-surface rules that fixed radii with !important.
  if (railCorners.get(rail) > 0) glider.style.setProperty('border-radius', `${radius}px`, 'important')
  else glider.style.removeProperty('border-radius')
}

function showSelection(rail, item) {
  rail.dataset.ready = String(Boolean(item && rail.offsetWidth))
  if (!item || !rail.offsetWidth) return
  const box = { x: item.offsetLeft, y: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight }
  placeGlider(rail, box, rail.dataset.railAxis === 'block', true)
}

// Past an end the pill follows the pointer with growing resistance, up to about 24px.
const rubber = over => Math.sign(over) * 24 * (1 - Math.exp(-Math.abs(over) / 60))
const EDGE = 2 // the gap the pill keeps from the rail's edge while stretched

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
  const box = { x: mix('x'), y: mix('y'), width: mix('width'), height: mix('height') }
  // Past an end, the pill uses the little room left inside the rail, then squashes against
  // the edge. It never slides outside, where the rail would clip it out of sight.
  if (stretch) {
    const [pos, size, railSize] = gesture.vertical ? ['y', 'height', rail.hasAttribute('data-rail-scrollable') ? rail.scrollHeight : rail.clientHeight] : ['x', 'width', rail.clientWidth]
    // The held pill is drawn slightly larger than its box; keep that growth inside the rail too.
    const pill = rail.querySelector('.ps-selection-rail__glider')
    const grow = pill ? Math.max(0, (pill.getBoundingClientRect()[size] - (gesture.vertical ? pill.offsetHeight : pill.offsetWidth)) / 2) : 0
    const gap = EDGE + grow
    const room = Math.max(0, stretch < 0 ? box[pos] - gap : railSize - gap - box[pos] - box[size])
    const slide = Math.min(Math.abs(stretch), room)
    const squash = Math.min((Math.abs(stretch) - slide) * 0.6, box[size] * 0.15)
    box[pos] += Math.sign(stretch) * slide + (stretch > 0 ? squash : 0)
    box[size] -= squash
  }
  rail.dataset.ready = 'true'
  placeGlider(rail, box, gesture.vertical)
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
  useRefraction(glider, lens, useGlassBending() && dragEnabled)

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

  // pan-y lets the page scroll over the rail, but once a sideways drag has started the
  // browser must not take the finger back: drifting above or below the rail would start a
  // scroll, cancel the pointer and snap the pill home. React's touch listeners are passive,
  // so this one is added natively to be allowed to cancel the scroll.
  useEffect(() => {
    const rail = root.current
    if (!dragEnabled || !rail) return
    const holdScroll = event => {
      if (pointer.current?.dragging && event.cancelable) event.preventDefault()
    }
    rail.addEventListener('touchmove', holdScroll, { passive: false })
    return () => rail.removeEventListener('touchmove', holdScroll)
  }, [dragEnabled])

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

    gesture.lastX = event.clientX
    gesture.lastY = event.clientY
    followPointer(rail, gesture, dragAxis === 'block' ? dy : dx)
  }

  const finish = event => {
    const gesture = pointer.current
    if (!gesture || event.pointerId !== gesture.id) return
    pointer.current = null
    const rail = event.currentTarget
    delete rail.dataset.lensHeld
    if (!gesture.dragging) return
    suppressClick.current = true
    delete rail.dataset.dragging
    const active = rail.querySelector(activeSelector)
    // However the touch ends (iOS often sends pointercancel or lost capture instead of pointerup),
    // pick the option the highlight sits on, from the last tracked position.
    followPointer(rail, gesture, dragAxis === 'block' ? gesture.lastY - gesture.y : gesture.lastX - gesture.x)
    const target = gesture.hovered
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
        onPointerUpCapture: event => finish(event),
        onPointerCancelCapture: event => finish(event),
        onLostPointerCapture: event => {
          if (event.target === event.currentTarget) finish(event)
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
