import PressButton from './PressButton'
import { forwardRef, useState } from 'react'
import './Verification.css'
import SwapIcon from './SwapIcon'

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
          <SwapIcon name={visible ? 'eye-off' : 'eye'} size={20} />
        )}
      </PressButton>
    </span>
  )
})
export default PasswordInput
