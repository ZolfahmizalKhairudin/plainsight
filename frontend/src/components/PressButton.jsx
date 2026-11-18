import { forwardRef, useCallback, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { haptic, usePress } from '@zakisheriff/liquid-glass'

function withPress(Element) {
  return forwardRef(function PressControl(
    { draggable, disabled, nativeDrag, onPointerDown, onDragStart, className = '', children, ...props },
    forwardedRef
  ) {
    const element = useRef(null)
    const [stationary, setStationary] = useState(true)
    usePress(element, { disabled: disabled || nativeDrag || Boolean(draggable) || stationary })

    const attach = useCallback(
      node => {
        element.current = node
        if (node) setStationary(Boolean(node.closest('.navbar, .ps-selection-rail, [role="slider"]')))
        if (typeof forwardedRef === 'function') forwardedRef(node)
        else if (forwardedRef) forwardedRef.current = node
      },
      [forwardedRef]
    )

    return (
      <Element
        ref={attach}
        draggable={nativeDrag || draggable ? draggable : false}
        disabled={disabled}
        className={`ps-press ${className}`}
        data-native-drag={nativeDrag || draggable ? '' : undefined}
        {...props}
        onPointerDown={event => {
          if (
            !disabled &&
            !nativeDrag &&
            !draggable &&
            event.isPrimary &&
            event.button === 0 &&
            String(props['aria-disabled']) !== 'true'
          )
            haptic()
          onPointerDown?.(event)
        }}
        onDragStart={event => {
          if (!nativeDrag && !draggable) event.preventDefault()
          onDragStart?.(event)
        }}
      >
        {children}
      </Element>
    )
  })
}

const PressButton = withPress('button')
export const PressLink = withPress(Link)
export const PressAnchor = withPress('a')
export default PressButton
