import { forwardRef, useCallback, useRef } from 'react'
import { Link } from 'react-router-dom'
import { haptic, usePress } from '@zakisheriff/liquid-glass'

function withPress(Element) {
  return forwardRef(function PressControl({ draggable, disabled, nativeDrag, onPointerDown, ...props }, forwardedRef) {
    const element = useRef(null)
    usePress(element, { disabled: disabled || nativeDrag || Boolean(draggable) })
    const attach = useCallback(node => {
      element.current = node
      if (typeof forwardedRef === 'function') forwardedRef(node)
      else if (forwardedRef) forwardedRef.current = node
    }, [forwardedRef])

    return <Element ref={attach} draggable={draggable} disabled={disabled} {...props}
      onPointerDown={event => {
        if (!disabled && event.isPrimary && event.button === 0 && String(props['aria-disabled']) !== 'true') haptic()
        onPointerDown?.(event)
      }} />
  })
}

const PressButton = withPress('button')
export const PressLink = withPress(Link)
export const PressAnchor = withPress('a')
export default PressButton
