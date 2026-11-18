import PressButton from './PressButton'
import { forwardRef, useState } from 'react'
import './Verification.css'

const PasswordInput = forwardRef(function PasswordInput(
  { className = 'input', style, textToggle = false, ...props },
  ref
) {
  const [visible, setVisible] = useState(false)
  return (
    <span className={textToggle ? 'password-field password-field--text-toggle' : 'password-field'} style={style}>
      <input {...props} ref={ref} className={className} type={visible ? 'text' : 'password'} />
      <PressButton
        className="password-field__toggle"
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        disabled={props.disabled}
        onClick={() => setVisible(v => !v)}
      >
        {textToggle ? (
          <span>{visible ? 'Hide' : 'Show'}</span>
        ) : (
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {visible ? (
              <>
                <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.2 10.2 0 0112 5c6 0 10 7 10 7a19 19 0 01-3.1 3.7M6.1 6.1A21 21 0 002 12s4 7 10 7a10 10 0 005.9-1.9" />
              </>
            ) : (
              <>
                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        )}
      </PressButton>
    </span>
  )
})
export default PasswordInput
