import PressButton from './PressButton'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { currentDialog, subscribeDialogs, settleDialog } from '../services/dialogs'
import './SiteDialogs.css'

export default function SiteDialogs() {
  const request = useSyncExternalStore(subscribeDialogs, currentDialog, () => null)
  const ref = useRef(null)
  const [value, setValue] = useState('')
  const titleId = useId()
  const messageId = useId()
  const inputId = useId()
  useEffect(() => {
    if (!request) return
    const dialog = ref.current
    const overflow = document.body.style.overflow
    setValue(request.defaultValue)
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [request?.id])
  const dismiss = () => {
    if (request)
      settleDialog(request.id, request.type === 'prompt' ? null : request.type === 'alert' ? undefined : false)
  }
  const accept = () => {
    if (request)
      settleDialog(request.id, request.type === 'prompt' ? value : request.type === 'alert' ? undefined : true)
  }
  const backdrop = event => {
    if (event.target !== event.currentTarget) return
    const r = event.currentTarget.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
      dismiss()
  }
  return (
    <dialog
      ref={ref}
      className="site-dialog"
      aria-labelledby={request ? titleId : undefined}
      aria-describedby={request ? messageId : undefined}
      onCancel={e => {
        e.preventDefault()
        dismiss()
      }}
      onClick={backdrop}
    >
      {request && (
        <form
          onSubmit={e => {
            e.preventDefault()
            accept()
          }}
        >
          <h2 id={titleId}>{request.title}</h2>
          <p id={messageId}>{request.message}</p>
          {request.type === 'prompt' && (
            <div className="site-dialog__field">
              <label className="label" htmlFor={inputId}>
                Confirmation text
              </label>
              <input
                id={inputId}
                className="input"
                autoFocus
                value={value}
                onChange={e => setValue(e.target.value)}
                autoComplete="off"
              />
            </div>
          )}
          <div className="site-dialog__actions">
            {request.type !== 'alert' && (
              <PressButton
                type="button"
                className="btn btn--ghost"
                autoFocus={request.type === 'confirm'}
                onClick={dismiss}
              >
                Cancel
              </PressButton>
            )}
            <PressButton
              type="submit"
              autoFocus={request.type === 'alert'}
              className={`btn ${request.destructive ? 'btn--danger' : 'btn--primary'}`}
            >
              {request.confirmLabel}
            </PressButton>
          </div>
        </form>
      )}
    </dialog>
  )
}
