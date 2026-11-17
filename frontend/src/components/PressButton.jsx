import { forwardRef, useCallback, useEffect, useRef, useState } from 'react'
import { useGlassAvailable } from '../services/useLiquidGlass'
import { Link } from 'react-router-dom'
import { haptic, usePress, useRefraction } from '@zakisheriff/liquid-glass'

function withPress(Element) {
  return forwardRef(function PressControl({
    draggable, disabled, nativeDrag, onPointerDown, onDragStart, className = '', children, ...props
  }, forwardedRef) {
    const element = useRef(null)
    const glass = useRef(null)
    const release = useRef(null)
    const timer = useRef(0)
    const [held, setHeld] = useState(false)
    const available = useGlassAvailable()
    useRefraction(glass, { kind: 'surface', bezel: 10, thickness: 12, strength: 1 }, available && held)
    usePress(glass, { disabled: disabled || nativeDrag || Boolean(draggable) })

    const attach = useCallback(node => {
      element.current = node
      if (typeof forwardedRef === 'function') forwardedRef(node)
      else if (forwardedRef) forwardedRef.current = node
    }, [forwardedRef])

    useEffect(() => () => {
      release.current?.()
      window.clearTimeout(timer.current)
    }, [])

    const press = event => {
      const permitted = !disabled && !nativeDrag && !draggable && event.isPrimary
        && event.button === 0 && String(props['aria-disabled']) !== 'true'
        && !element.current?.closest('[data-rail-axis]')
      if (permitted) {
        const control = element.current
        const layer = glass.current
        release.current?.()
        window.clearTimeout(timer.current)
        // Read the resting control before hiding its paint. Its layout, text,
        // focus and click target stay on the original element throughout.
        control.removeAttribute('data-glass-held')
        const paint = window.getComputedStyle(control)
        Object.assign(layer.style, {
          background: paint.background,
          border: paint.border,
          borderRadius: paint.borderRadius,
          boxShadow: paint.boxShadow,
        })
        control.setAttribute('data-glass-held', '')
        setHeld(true)
        layer.dispatchEvent(new PointerEvent('pointerdown', {
          pointerId: event.pointerId, pointerType: event.pointerType,
          isPrimary: true, button: 0, clientX: event.clientX, clientY: event.clientY,
        }))
        haptic()

        const cleanup = () => {
          window.removeEventListener('pointerup', end)
          window.removeEventListener('pointercancel', end)
          window.removeEventListener('blur', end)
          release.current = null
        }
        const end = next => {
          if (next.type !== 'blur' && next.pointerId !== event.pointerId) return
          cleanup()
          timer.current = window.setTimeout(() => {
            control.removeAttribute('data-glass-held')
            setHeld(false)
          }, 650)
        }
        release.current = cleanup
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
        window.addEventListener('blur', end)
      }
      onPointerDown?.(event)
    }

    return <Element ref={attach} draggable={nativeDrag || draggable ? draggable : false} disabled={disabled}
      className={`ps-press ${className}`} data-native-drag={nativeDrag || draggable ? '' : undefined} {...props} onPointerDown={press}
      onDragStart={event => {
        if (!nativeDrag && !draggable) event.preventDefault()
        onDragStart?.(event)
      }}>
      {children}
      <span ref={glass} className={`ps-press__glass${available ? ' lg-glass' : ''}`} aria-hidden="true" />
    </Element>
  })
}

const PressButton = withPress('button')
export const PressLink = withPress(Link)
export const PressAnchor = withPress('a')
export default PressButton
