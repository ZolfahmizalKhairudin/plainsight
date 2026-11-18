import { useRef, useState } from 'react'

/** One native input preserves mobile OTP autofill, paste and editing semantics.
 * The six visible slots are presentation only, as in Bencho's preview.
 */
export default function OneTimeCode({ value, onChange, disabled = false, invalid = false, describedBy, inputRef }) {
  const input = useRef(null),
    cells = useRef([])
  const [focused, setFocused] = useState(false),
    [cursor, setCursor] = useState(0)
  const update = text => onChange(text.replace(/[^0-9]/g, '').slice(0, 6))
  return (
    <div
      className="ps-code"
      data-focused={focused || undefined}
      data-invalid={invalid || undefined}
      onClick={event => {
        if (disabled || event.button !== 0) return
        const index = cells.current.findIndex(cell => {
          const r = cell.getBoundingClientRect()
          return event.clientX >= r.left && event.clientX <= r.right
        })
        if (index < 0) return
        input.current.focus({ preventScroll: true })
        const at = Math.min(index, value.length)
        input.current.setSelectionRange(at, Math.min(at + 1, value.length))
        setCursor(at)
      }}
    >
      <input
        ref={node => {
          input.current = node
          if (typeof inputRef === 'function') inputRef(node)
          else if (inputRef) inputRef.current = node
        }}
        className="ps-code__input"
        aria-label="Six-digit verification code"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={6}
        pattern="[0-9]{6}"
        required
        value={value}
        disabled={disabled}
        onChange={event => update(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSelect={event => setCursor(Math.min(5, event.target.selectionStart || 0))}
        onPaste={event => {
          event.preventDefault()
          update(event.clipboardData.getData('text'))
        }}
      />
      <div className="ps-code__slots" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span
            key={index}
            ref={node => {
              cells.current[index] = node
            }}
            className="ps-code__slot"
            data-active={(focused && cursor === index) || undefined}
            data-filled={!!value[index] || undefined}
          >
            <span key={value[index] || 'empty'}>{value[index] || ''}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
