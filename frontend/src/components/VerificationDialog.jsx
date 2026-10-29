import useSentFeedback from '../services/useSentFeedback'
import { useEffect, useId, useRef, useState } from 'react'
import './SiteDialogs.css'
import './Verification.css'

export default function VerificationDialog({ open, title = 'Verify your email', email, message, busy = false, error = '', resendAt = 0, onVerify, onResend, onClose, children }) {
  const { sent, markSent } = useSentFeedback()
  const dialogRef = useRef(null)
  const inputs = useRef([])
  const [digits, setDigits] = useState(Array(6).fill(''))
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
    setDigits(Array(6).fill(''))
    if (!dialog.open) dialog.showModal()
    document.body.style.overflow = 'hidden'
    inputs.current[0]?.focus()
    return () => { dialog.close(); document.body.style.overflow = overflow; if (active?.isConnected) active.focus() }
  }, [open])
  function fill(index, value) {
    const clean = value.replace(/\D/g, '').slice(0, 6)
    const next = [...digits]
    if (!clean) next[index] = ''
    else for (let j = 0; j < clean.length && index + j < 6; j++) next[index + j] = clean[j]
    setDigits(next)
    if (clean) inputs.current[Math.min(5, index + clean.length)]?.focus()
  }
  function keyDown(e, index) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault(); const next = [...digits]; next[index - 1] = ''; setDigits(next); inputs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowLeft') { e.preventDefault(); inputs.current[Math.max(0, index - 1)]?.focus() }
    if (e.key === 'ArrowRight') { e.preventDefault(); inputs.current[Math.min(5, index + 1)]?.focus() }
  }
  return <dialog ref={dialogRef} className="site-dialog verification-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-message`} onCancel={e => { e.preventDefault(); if (!busy) onClose() }} onClick={e => {
    if (e.target !== e.currentTarget || busy) return
    const r = e.currentTarget.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
  }}>
    <form onSubmit={e => { e.preventDefault(); if (!busy && digits.every(Boolean)) onVerify(digits.join('')) }}>
      <div className="site-dialog__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg></div>
      <h2 id={`${id}-title`}>{title}</h2>
      <p id={`${id}-message`}>{message || <>We sent a six-digit code to <strong>{email}</strong>. Enter it below to continue.</>}</p>
      <div className="otp-boxes" role="group" aria-label="Six-digit verification code">
        {digits.map((digit, index) => <input key={index} ref={el => {inputs.current[index] = el}} className="input otp-box" aria-label={`Code digit ${index + 1}`} type="text" inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} maxLength={6} pattern="[0-9]*" value={digit} disabled={busy} onChange={e => fill(index, e.target.value)} onKeyDown={e => keyDown(e, index)} onFocus={e => e.target.select()} onPaste={e => {e.preventDefault();fill(index, e.clipboardData.getData('text'))}} />)}
      </div>
      <p className="verification-hint">The code expires in 10 minutes. You can paste all six digits.</p>
      {error && <div className="alert alert--error verification-error" role="alert">{error}</div>}
      <button type="button" className={`verification-resend${sent ? ' email-action--sent' : ''}`} aria-live="polite" disabled={busy || sent || remaining > 0} onClick={async () => { const ok = await onResend(); if (ok) { markSent(); setDigits(Array(6).fill('')); inputs.current[0]?.focus() } }}>{sent ? 'Sent' : remaining > 0 ? `Resend code in ${remaining}s` : 'Resend code'}</button>
      {children}
      <div className="site-dialog__actions"><button type="button" className="btn btn--ghost" disabled={busy} onClick={onClose}>Cancel</button><button className="btn btn--primary" disabled={busy || !digits.every(Boolean)}>{busy ? 'Verifying…' : 'Verify code'}</button></div>
    </form>
  </dialog>
}
