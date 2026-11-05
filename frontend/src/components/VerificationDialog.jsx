import useSentFeedback from '../services/useSentFeedback'
import { useEffect, useId, useRef, useState } from 'react'
import OneTimeCode from './OneTimeCode'
import SlideToConfirm from './SlideToConfirm'
import './SiteDialogs.css'
import './Verification.css'

export default function VerificationDialog({ open, title = 'Verify your email', email, message, busy = false, error = '', resendAt = 0, onVerify, onResend, onClose, children, slideConfirm = false, confirmLabel = 'Slide to verify code', confirmResetKey }) {
  const { sent, markSent } = useSentFeedback()
  const dialogRef = useRef(null)
  const codeInput = useRef(null), formRef = useRef(null), slideRef = useRef(null)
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
    if (!open) return
    const active = document.activeElement
    const overflow = document.body.style.overflow
    const dialog = dialogRef.current
    setCode('')
    if (!dialog.open) dialog.showModal()
    document.body.style.overflow = 'hidden'
    codeInput.current?.focus()
    return () => { dialog.close(); document.body.style.overflow = overflow; if (active?.isConnected) active.focus() }
  }, [open])
  return <dialog ref={dialogRef} className="site-dialog verification-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-message`} onCancel={e => { e.preventDefault(); if (!busy) onClose() }} onClick={e => {
    if (e.target !== e.currentTarget || busy) return
    const r = e.currentTarget.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
  }}>
    <form ref={formRef} onSubmit={e => { e.preventDefault(); if (slideConfirm) slideRef.current?.focus(); else if (!busy && code.length === 6) onVerify(code) }}>
      <div className="site-dialog__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg></div>
      <h2 id={`${id}-title`}>{title}</h2>
      <p id={`${id}-message`}>{message || <>We sent a six-digit code to <strong>{email}</strong>. Enter it below to continue.</>}</p>
      <OneTimeCode value={code} onChange={setCode} inputRef={codeInput} disabled={busy} invalid={!!error} describedBy={`${id}-hint${error ? ` ${id}-error` : ''}`} />
      <p id={`${id}-hint`} className="verification-hint">The code expires in 10 minutes. You can paste all six digits.</p>
      {error && <div id={`${id}-error`} className="alert alert--error verification-error" role="alert">{error}</div>}
      <button type="button" className={`verification-resend${sent ? ' email-action--sent' : ''}`} aria-live="polite" disabled={busy || sent || remaining > 0} onClick={async () => { const ok = await onResend(); if (ok) { markSent(); setCode(''); codeInput.current?.focus() } }}>{sent ? 'Sent' : remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code'}</button>
      {children}
      {slideConfirm && <SlideToConfirm ref={slideRef} label={confirmLabel} busyLabel="Verifying…" successLabel="Verified" disabled={busy || code.length !== 6} busy={busy} resetKey={`${open}-${code}-${confirmResetKey}`} validate={() => formRef.current.reportValidity()} onConfirm={() => onVerify(code)} />}
      <div className="site-dialog__actions"><button type="button" className="btn btn--ghost" disabled={busy} onClick={onClose}>Cancel</button>{!slideConfirm && <button className="btn btn--primary" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Verify code'}</button>}</div>
    </form>
  </dialog>
}
