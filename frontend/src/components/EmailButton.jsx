import { useRef, useState } from 'react'
import { useAuth } from '../AuthContext'
import api, { getErrorMessage } from '../services/api'
import { confirmDialog } from '../services/dialogs'

export default function EmailButton({ endpoint, body, description = 'this analysis report', small = false, disabled = false }) {
  const { user } = useAuth()
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const locked = useRef(false)
  async function send() {
    if (locked.current || disabled) return
    locked.current = true
    try {
      const confirmed = await confirmDialog(`Send ${description} to ${user.email}? It will include the document details shown here.`, { title: 'Email a copy', confirmLabel: 'Send email' })
      if (!confirmed) return
      setSending(true); setMessage(''); setFailed(false)
      const { data } = await api.post(endpoint, body ?? {})
      setMessage(data.message)
    } catch (error) {
      setFailed(true); setMessage(getErrorMessage(error, 'Could not send email. Please try again later.'))
    } finally { locked.current = false; setSending(false) }
  }
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxWidth: 300 }}>
    <button type="button" className={`btn btn--ghost${small ? ' btn--sm' : ''}`} disabled={sending || disabled} onClick={send} aria-busy={sending}>{sending ? 'Sending…' : 'Send to email'}</button>
    {message && <span role={failed ? 'alert' : 'status'} style={{ fontSize: '.8rem', color: failed ? 'var(--danger)' : 'var(--ink-2)' }}>{message}</span>}
  </div>
}
