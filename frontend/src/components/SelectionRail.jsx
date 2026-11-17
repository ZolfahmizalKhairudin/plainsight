import { forwardRef, useCallback, useLayoutEffect, useRef } from 'react'
import { useRefraction } from '@zakisheriff/liquid-glass'
import { useGlassAvailable } from '../services/useLiquidGlass'

const lens = { kind: 'lens', bezel: 8, thickness: 12, zoom: 1.12, dispersion: 0.25 }

function showSelection(rail, item, offsetX = 0, offsetY = 0) {
  rail.dataset.ready = String(Boolean(item && rail.offsetWidth))
  if (!item || !rail.offsetWidth) return
  rail.style.setProperty('--rail-x', `${item.offsetLeft + offsetX}px`)
  rail.style.setProperty('--rail-y', `${item.offsetTop + offsetY}px`)
  rail.style.setProperty('--rail-w', `${item.offsetWidth}px`)
  rail.style.setProperty('--rail-h', `${item.offsetHeight}px`)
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

const SelectionRail = forwardRef(function SelectionRail({
  children, className = '', activeSelector = '[aria-pressed="true"]',
  dragAxis = 'inline', dragItems = 'button, a[href]', ...props
}, forwardedRef) {
  const root = useRef(null)
  const glider = useRef(null)
  const pointer = useRef(null)
  const suppressClick = useRef(false)
  const available = useGlassAvailable()
  const dragEnabled = dragAxis !== 'none'

  useRefraction(glider, lens, available && dragEnabled)

  const attach = useCallback(node => {
    root.current = node
    if (typeof forwardedRef === 'function') forwardedRef(node)
    else if (forwardedRef) forwardedRef.current = node
  }, [forwardedRef])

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
      Array.from(rail.children).filter(child => child !== glider.current).forEach(child => observer.observe(child))
      measure()
    }
    observeControls()
    const childrenObserver = new MutationObserver(observeControls)
    childrenObserver.observe(rail, { childList: true })
    return () => { observer.disconnect(); childrenObserver.disconnect() }
  }, [activeSelector, dragAxis])

  useLayoutEffect(() => {
    if (!pointer.current?.dragging) showSelection(root.current, root.current.querySelector(activeSelector))
  })


  const start = event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('.ps-press__glass')) return
    suppressClick.current = false
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    pointer.current = null
    const rail = event.currentTarget
    const items = Array.from(rail.children).filter(node => node.matches(dragItems)
      && !node.matches(':disabled,[aria-disabled="true"]') && node.offsetWidth)
    if (items.length < 2) return
    const control = event.target.closest('button, a[href]')
    if (control && !items.includes(control)) return
    const active = rail.querySelector(activeSelector)
    const origin = items.includes(active) ? active : control ?? nearestItem(rail, items, event)
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, items, origin, dragging: false }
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
      if (across > 7 && across > along) { pointer.current = null; return }
      if (along < 7) return
      gesture.dragging = true
      rail.dataset.dragging = ''
      rail.setPointerCapture(event.pointerId)
    }

    const item = nearestItem(rail, gesture.items, event)
    const offsetX = dragAxis === 'inline' ? Math.max(-14, Math.min(14, dx * .15)) : 0
    const offsetY = dragAxis === 'block' ? Math.max(-14, Math.min(14, dy * .15)) : 0
    showSelection(rail, item ?? gesture.origin, offsetX, offsetY)
  }

  const finish = (event, commit) => {
    const gesture = pointer.current
    if (!gesture || event.pointerId !== gesture.id) return
    pointer.current = null
    if (!gesture.dragging) return
    const rail = event.currentTarget
    suppressClick.current = true
    delete rail.dataset.dragging
    const box = rail.getBoundingClientRect()
    const inside = event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom
    const active = rail.querySelector(activeSelector)
    const target = commit && inside ? nearestItem(rail, gesture.items, event) : null
    showSelection(rail, target || active)
    if (target && target !== active) {
      target.focus({ preventScroll: true })
      target.click()
    }
  }

  const dragEvents = dragEnabled ? {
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
  } : {}

  return <div ref={attach} className={`ps-selection-rail ${className}`}
    data-rail-axis={dragEnabled ? dragAxis : undefined} {...props} {...dragEvents}>
    <span ref={glider} className={`ps-selection-rail__glider${available && dragEnabled ? ' lg-glass' : ''}`}
      aria-hidden="true" />{children}
  </div>
})
export default SelectionRail
