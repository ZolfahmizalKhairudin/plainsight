import PressButton from './PressButton'
import { useEffect, useId, useRef } from 'react'
import GmailLink from './GmailLink'
import './SiteDialogs.css'
import './Verification.css'

export default function EmailChangeDialog({ open, currentEmail, newEmail, busy, onClose }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const active = document.activeElement
    const overflow = document.body.style.overflow
    const dialog = ref.current
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
      if (active?.isConnected) active.focus()
    }
  }, [open])
  return (
    <dialog
      ref={ref}
      className="site-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      onCancel={e => {
        e.preventDefault()
        if (!busy) onClose()
      }}
    >
      <h2 id={`${id}-title`}>Check your email</h2>
      <p id={`${id}-body`}>
        We sent an approval link to <strong>{currentEmail}</strong>. Open that email and approve the change. Then verify
        the second email sent to <strong>{newEmail}</strong>.
      </p>
      <p className="email-change__note">
        Your current email stays unchanged until both steps are complete. If Gmail opens a different inbox, switch to
        the address shown above. You can also use your usual email app.
      </p>
      <div className="site-dialog__actions">
        <GmailLink inline />
        <PressButton type="button" className="btn btn--ghost" autoFocus disabled={busy} onClick={onClose}>
          Done
        </PressButton>
      </div>
    </dialog>
  )
}
