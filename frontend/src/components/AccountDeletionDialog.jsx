import PressButton from './PressButton'
import { useEffect, useId, useRef, useState } from 'react'
import { getErrorMessage } from '../services/api'
import SlideToConfirm from './SlideToConfirm'
import './SiteDialogs.css'

export default function AccountDeletionDialog({ onDelete, onClose }) {
  const ref = useRef(null)
  const slide = useRef(null)
  const pending = useRef(false)
  const alive = useRef(true)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const id = useId()

  useEffect(() => {
    alive.current = true
    const active = document.activeElement
    const overflow = document.body.style.overflow
    const dialog = ref.current
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      alive.current = false
      dialog.close()
      document.body.style.overflow = overflow
      if (active?.isConnected) active.focus()
    }
  }, [])

  async function remove() {
    if (pending.current || value !== 'DELETE') return false
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await onDelete()
      return true
    } catch (err) {
      if (alive.current) setError(getErrorMessage(err, 'Could not delete the account. Please retry.'))
      return false
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }

  return (
    <dialog
      ref={ref}
      className="site-dialog account-deletion-dialog"
      aria-labelledby={id + '-title'}
      aria-describedby={id + '-description'}
      onCancel={event => {
        event.preventDefault()
        if (!pending.current) onClose()
      }}
    >
      <form
        onSubmit={event => {
          event.preventDefault()
          slide.current?.focus()
        }}
      >
        <h2 id={id + '-title'}>Delete your account?</h2>
        <p id={id + '-description'}>Your account and saved work will be permanently deleted. This cannot be undone.</p>
        <div className="site-dialog__field">
          <label className="label" htmlFor={id + '-confirm'}>
            Type DELETE to confirm
          </label>
          <input
            id={id + '-confirm'}
            className="input"
            autoFocus
            required
            pattern="DELETE"
            maxLength={6}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={value}
            disabled={busy}
            onChange={event => setValue(event.target.value)}
          />
        </div>
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        <SlideToConfirm
          ref={slide}
          label="Slide to delete account"
          busyLabel="Deleting account…"
          successLabel="Account deleted"
          handleText="Drag"
          disabled={busy || value !== 'DELETE'}
          busy={busy}
          resetKey={value}
          onConfirm={remove}
        />
        <div className="site-dialog__actions">
          <PressButton type="button" className="btn btn--ghost" disabled={busy} onClick={onClose}>
            Cancel
          </PressButton>
        </div>
      </form>
    </dialog>
  )
}
