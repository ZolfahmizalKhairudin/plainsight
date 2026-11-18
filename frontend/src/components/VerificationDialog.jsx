import PressButton from './PressButton'
import useSentFeedback from '../services/useSentFeedback'
import { useEffect, useId, useRef, useState } from 'react'
import OneTimeCode from './OneTimeCode'
import GmailLink from './GmailLink'
import './SiteDialogs.css'
import './Verification.css'

export default function VerificationDialog({
  open,
  title = 'Verify your identity',
  email,
  message,
  busy = false,
  error = '',
  resendAt = 0,
  onVerify,
  onResend,
  onClose,
  autoVerifyReady = true,
  children,
}) {
  const { sent, markSent } = useSentFeedback()
  const dialogRef = useRef(null)
  const codeInput = useRef(null)
  const formRef = useRef(null)
  const attemptedCode = useRef('')
  const [code, setCode] = useState('')
  const [remaining, setRemaining] = useState(0)
  const id = useId()
  useEffect(() => {
    setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)))
    if (!open) return
    const timer = setInterval(() => setRemaining(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000))), 1000)
    return () => clearInterval(timer)
  }, [open, resendAt])
  useEffect(() => {
    setCode('')
    attemptedCode.current = ''
    if (!open) return
    const active = document.activeElement
    const overflow = document.body.style.overflow
    const dialog = dialogRef.current
    if (!dialog.open) dialog.showModal()
    document.body.style.overflow = 'hidden'
    codeInput.current?.focus()
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
      if (active?.isConnected) active.focus()
    }
  }, [open])
  useEffect(() => {
    if (!open || busy || !autoVerifyReady || code.length !== 6 || attemptedCode.current === code) return
    const form = formRef.current
    if (form?.checkValidity()) form.requestSubmit()
  }, [open, busy, autoVerifyReady, code])

  function changeCode(next) {
    if (next !== code) attemptedCode.current = ''
    setCode(next)
  }

  function submit(event) {
    event.preventDefault()
    if (busy || code.length !== 6) return
    attemptedCode.current = code
    onVerify(code)
  }

  return (
    <dialog
      ref={dialogRef}
      className="site-dialog verification-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      onCancel={e => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      onClick={e => {
        if (e.target !== e.currentTarget || busy) return
        const r = e.currentTarget.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
      }}
    >
      <form ref={formRef} className="verification-dialog__panel" onSubmit={submit}>
        <header className="verification-dialog__header">
          <span className="verification-dialog__emblem" aria-hidden="true">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 7 5.7a1.6 1.6 0 0 0 2 0L20 7" />
            </svg>
          </span>
          <h2 id={`${id}-title`}>{title}</h2>
          <p id={`${id}-message`}>
            {message || (
              <>
                Enter the 6-digit code sent to <strong className="verification-dialog__address">{email}</strong>
              </>
            )}
          </p>
          <GmailLink compact />
        </header>
        <OneTimeCode
          value={code}
          onChange={changeCode}
          inputRef={codeInput}
          disabled={busy}
          invalid={!!error}
          describedBy={`${id}-hint${error ? ` ${id}-error` : ''}`}
        />
        {error && (
          <div id={`${id}-error`} className="alert alert--error verification-error" role="alert">
            {error}
          </div>
        )}
        {children && <div className="verification-dialog__fields">{children}</div>}
        <PressButton
          type="submit"
          className="btn btn--primary verification-dialog__verify"
          disabled={busy || code.length !== 6}
        >
          {busy ? 'Verifying…' : children ? 'Reset password' : 'Verify code'}
        </PressButton>
        <div className="verification-dialog__resend">
          <span>Didn’t get a code?</span>
          <PressButton
            type="button"
            className={`verification-resend${sent ? ' email-action--sent' : ''}`}
            disabled={busy || sent || remaining > 0}
            onClick={async () => {
              const ok = await onResend()
              if (ok) {
                markSent()
                changeCode('')
                codeInput.current?.focus()
              }
            }}
          >
            {sent ? 'Sent' : remaining > 0 ? `Resend in ${remaining}s` : 'Resend code'}
          </PressButton>
        </div>
        <PressButton type="button" className="verification-dialog__cancel" disabled={busy} onClick={onClose}>
          Cancel verification
        </PressButton>
      </form>
      <details className="verification-dialog__help">
        <summary>Why verify?</summary>
        <p id={`${id}-hint`}>
          The code confirms you can access this email address. It expires in 10 minutes. You can paste all six digits.
        </p>
      </details>
    </dialog>
  )
}
