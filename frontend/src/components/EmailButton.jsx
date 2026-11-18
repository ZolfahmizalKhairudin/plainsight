import PressButton from './PressButton'
import { useRef, useState } from 'react'
import { useAuth } from '../AuthContext'
import api, { getErrorMessage } from '../services/api'
import { confirmDialog } from '../services/dialogs'
import useSentFeedback from '../services/useSentFeedback'

export default function EmailButton({
  endpoint,
  body,
  description = 'this analysis report',
  small = false,
  disabled = false,
}) {
  const { user } = useAuth()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const { sent, markSent } = useSentFeedback()
  const locked = useRef(false)
  async function send() {
    if (locked.current || disabled || sending || sent) return
    locked.current = true
    try {
      const confirmed = await confirmDialog(
        `Send ${description} to ${user.email}? It will include the document details shown here.`,
        { title: 'Email a copy', confirmLabel: 'Send email' }
      )
      if (!confirmed) return
      setSending(true)
      setError('')
      await api.post(endpoint, body ?? {})
      markSent()
    } catch (error) {
      setError(getErrorMessage(error, 'Could not send email. Please try again later.'))
    } finally {
      locked.current = false
      setSending(false)
    }
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 300 }}>
      <PressButton
        type="button"
        className={`btn btn--ghost${small ? ' btn--sm' : ''}${sent ? ' email-action--sent' : ''}`}
        disabled={sending || sent || disabled}
        onClick={send}
        aria-busy={sending}
        aria-live="polite"
      >
        {sending ? 'Sending…' : sent ? 'Sent' : 'Send to email'}
      </PressButton>
      {error && (
        <span role="alert" style={{ fontSize: 'calc(.8rem * var(--app-text-scale, 1))', color: 'var(--danger)' }}>
          {error}
        </span>
      )}
    </div>
  )
}
