import PressButton from '../components/PressButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
import PageIntro from '../components/PageIntro'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import './ContractChat.css'
import AssistantFace from '../components/AssistantFace'

export default function ContractChat({ admin = false }) {
  const { id } = useParams()
  // Remount when switching files so conversation and pending requests never leak across files.
  return <ChatSession key={`${admin}:${id}`} id={id} admin={admin} />
}

function ChatSession({ id, admin }) {
  const [document, setDocument] = useState(null)
  const [messages, setMessages] = useState([])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const controller = useRef(null)
  const bottom = useRef(null)
  const input = useRef(null)
  const endpoint = `/analyses/${id}/chat`
  const report = admin ? `/admin/analyses/${id}` : `/results/${id}`

  useEffect(() => {
    const request = new AbortController()
    setError('')
    api
      .get(endpoint, { signal: request.signal })
      .then(r => setDocument(r.data))
      .catch(e => {
        if (!request.signal.aborted) setError(getErrorMessage(e, 'Could not load this file.'))
      })
    return () => {
      request.abort()
      controller.current?.abort()
    }
  }, [endpoint, reload])
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [messages, busy])

  async function send(event) {
    event.preventDefault()
    const text = question.trim()
    if (!text || busy || !document?.ready) return
    const history = messages.slice(-8).map(m => ({ role: m.role, content: m.content }))
    const request = new AbortController()
    controller.current = request
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(endpoint, { question: text, history }, { signal: request.signal })
      if (request.signal.aborted) return
      setMessages(previous => [
        ...previous,
        { role: 'user', content: text },
        { role: 'assistant', content: data.answer, evidence: data.evidence },
      ])
      setQuestion('')
    } catch (e) {
      if (!request.signal.aborted) setError(getErrorMessage(e, 'Could not answer. Please try again.'))
    } finally {
      if (!request.signal.aborted) {
        setBusy(false)
        input.current?.focus()
      }
    }
  }

  return (
    <div className="page-container contract-chat-page">
      <Link className="back-link" to={report}>
        ← Back to report
      </Link>
      <PageIntro
        eyebrow="A conversation with your contract"
        title="Ask about your file"
        description={document?.file_name}
      >
        <PressButton
          className="btn btn--ghost btn--sm"
          disabled={busy || !messages.length}
          onClick={() => {
            setMessages([])
            setError('')
            input.current?.focus()
          }}
        >
          Clear chat
        </PressButton>
      </PageIntro>
      <p className="contract-chat-scope">
        Ask about this file and related concepts. Answers distinguish document facts from general background.
      </p>
      {!document && error && (
        <div role="alert">
          <p>{error}</p>
          <PressButton className="btn btn--ghost" onClick={() => setReload(n => n + 1)}>
            Retry
          </PressButton>
        </div>
      )}
      {document && !document.ready && (
        <div className="alert alert--error" role="alert">
          {document.reason} <Link to="/analyse">Upload document</Link>
        </div>
      )}
      <section
        className="contract-chat-log"
        role="log"
        aria-label="Document conversation"
        aria-live="polite"
        aria-busy={busy}
      >
        {!document && !error && <LoadingSkeleton layout="chat" label="Loading document…" />}
        {document && !messages.length && (
          <div className="contract-chat-empty">
            <AssistantFace size={64} expression="curious" track />
            <h2>What would you like to understand?</h2>
            <p>Ask in English or Bahasa Melayu.</p>
            <div className="contract-chat-prompts">
              {[
                'Summarise the main obligations.',
                'What payment terms are stated?',
                'Explain the termination terms.',
              ].map(prompt => (
                <PressButton
                  key={prompt}
                  className="btn btn--ghost btn--sm"
                  disabled={!document?.ready || busy}
                  onClick={() => {
                    setQuestion(prompt)
                    input.current?.focus()
                  }}
                >
                  {prompt}
                </PressButton>
              ))}
            </div>
          </div>
        )}
        {messages.map((message, index) => (
          <article key={index} className={`contract-chat-message contract-chat-message--${message.role}`}>
            <strong>{message.role === 'user' ? 'You' : 'Plainsight'}</strong>
            <p>{message.content}</p>
            {message.evidence?.length > 0 && (
              <details>
                <summary>Related document excerpts ({message.evidence.length})</summary>
                {message.evidence.map(item => (
                  <blockquote key={item.id}>
                    <strong>[{item.id}]</strong> {item.quote}
                  </blockquote>
                ))}
              </details>
            )}
          </article>
        ))}
        {busy && (
          <div className="contract-chat-thinking" role="status">
            <AssistantFace size={36} expression="thinking" />
            <span>Reading your document…</span>
          </div>
        )}
        <div ref={bottom} />
      </section>
      {document && error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      <form className="contract-chat-form" onSubmit={send}>
        <label htmlFor="contract-question">Your question</label>
        <textarea
          id="contract-question"
          ref={input}
          rows={3}
          maxLength={2000}
          value={question}
          onChange={event => setQuestion(event.target.value)}
          onKeyDown={event => {
            // Enter sends; Shift+Enter adds a line; never while an IME is still composing.
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            event.currentTarget.form.requestSubmit()
          }}
          disabled={!document?.ready || busy}
          placeholder="Ask something about this uploaded file…"
        />
        <div className="contract-chat-form-footer">
          <small>{question.length}/2000 · Enter to send, Shift+Enter for a new line · Chat clears when you leave this page.</small>
          <PressButton
            type="submit"
            className="btn btn--primary"
            disabled={!document?.ready || busy || !question.trim()}
          >
            {busy ? 'Answering…' : 'Send question'}
          </PressButton>
        </div>
      </form>
      <p className="contract-chat-note">
        Check important answers against the excerpts and original file. AI can misinterpret text.
      </p>
    </div>
  )
}
