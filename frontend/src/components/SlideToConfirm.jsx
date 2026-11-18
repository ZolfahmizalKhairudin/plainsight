import PressButton from './PressButton'
import { forwardRef, useEffect, useId, useRef, useState } from 'react'

/** Bencho-style interaction, independently implemented for real async forms.
 * Only the handle starts a drag. Ordinary form submission cannot confirm it.
 */
const SlideToConfirm = forwardRef(function SlideToConfirm(
  {
    label = 'Slide to confirm',
    busyLabel = 'Please wait…',
    successLabel = 'Confirmed',
    handleText,
    disabled = false,
    busy = false,
    resetKey,
    validate,
    onConfirm,
  },
  forwardedRef
) {
  const track = useRef(null),
    handle = useRef(null),
    drag = useRef(null)
  const progress = useRef(0),
    pending = useRef(false),
    mounted = useRef(true)
  const [position, setPosition] = useState(0),
    [done, setDone] = useState(false),
    [held, setHeld] = useState(false)
  const hintId = useId()
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const move = value => {
    progress.current = Math.max(0, Math.min(1, value))
    setPosition(progress.current)
  }
  const reset = () => {
    drag.current = null
    setHeld(false)
    move(0)
    setDone(false)
  }
  useEffect(() => {
    if (!pending.current) reset()
  }, [resetKey])
  useEffect(() => {
    if (disabled && !busy && !pending.current) reset()
  }, [disabled, busy])
  const confirm = async () => {
    if (pending.current || disabled || busy || done) return
    if (validate && !validate()) {
      reset()
      return
    }
    pending.current = true
    setHeld(false)
    move(1)
    try {
      const success = await onConfirm()
      if (mounted.current) {
        if (success === false) reset()
        else setDone(true)
      }
    } catch {
      if (mounted.current) reset()
    } finally {
      pending.current = false
    }
  }
  const release = event => {
    if (!drag.current || event.pointerId !== drag.current.id) return
    drag.current = null
    setHeld(false)
    if (progress.current >= 0.9) confirm()
    else move(0)
  }
  return (
    <div className="ps-slide-confirm">
      <div
        ref={track}
        className="ps-slide-confirm__track"
        data-held={held || undefined}
        data-done={done || undefined}
        data-disabled={disabled || busy || undefined}
        style={{ '--slide-progress': position }}
      >
        <span className="ps-slide-confirm__fill" aria-hidden="true" />
        <span className="ps-slide-confirm__label" style={{ opacity: busy || done ? 1 : 1 - position }}>
          {busy ? busyLabel : done ? successLabel : label}
        </span>
        <PressButton
          nativeDrag
          ref={node => {
            handle.current = node
            if (typeof forwardedRef === 'function') forwardedRef(node)
            else if (forwardedRef) forwardedRef.current = node
          }}
          className="ps-slide-confirm__handle"
          type="button"
          role="slider"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(position * 100)}
          aria-valuetext={busy ? busyLabel : done ? successLabel : `${Math.round(position * 100)} percent. ${label}`}
          aria-describedby={hintId}
          disabled={disabled || busy || done}
          onPointerDown={event => {
            if (event.button !== 0 || pending.current || disabled || busy || done) return
            const width = Math.max(1, track.current.clientWidth - handle.current.offsetWidth - 8)
            drag.current = { id: event.pointerId, start: event.clientX, width, initial: progress.current }
            event.currentTarget.setPointerCapture(event.pointerId)
            setHeld(true)
          }}
          onPointerMove={event => {
            const state = drag.current
            if (state && state.id === event.pointerId) move(state.initial + (event.clientX - state.start) / state.width)
          }}
          onPointerUp={release}
          onPointerCancel={() => {
            if (!pending.current) reset()
          }}
          onLostPointerCapture={() => {
            if (drag.current && !pending.current) reset()
          }}
          onKeyDown={event => {
            if (['Enter', ' '].includes(event.key)) {
              event.preventDefault()
              confirm()
            } else if (['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
              event.preventDefault()
              move(
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? 1
                    : progress.current + (['ArrowRight', 'ArrowUp'].includes(event.key) ? 0.1 : -0.1)
              )
            }
          }}
        >
          {handleText ? (
            <span>{handleText}</span>
          ) : (
            <svg
              aria-hidden="true"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {done ? <path d="m5 12 4 4L19 6" /> : <path d="M5 12h14m-6-6 6 6-6 6" />}
            </svg>
          )}
        </PressButton>
      </div>
      <p id={hintId} className="ps-slide-confirm__hint">
        Drag the handle to the end, or focus it and press Enter to confirm.
      </p>
      <span className="ps-sr-only" role="status">
        {busy ? busyLabel : done ? successLabel : ''}
      </span>
    </div>
  )
})
export default SlideToConfirm
