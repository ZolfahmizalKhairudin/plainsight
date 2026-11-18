import PressButton from '../components/PressButton'
import LoadingSkeleton, { SkeletonBlock, SkeletonStatus } from '../components/LoadingSkeleton'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import PageIntro from '../components/PageIntro'
import { directDocumentUploads, uploadDocumentToStorage } from '../services/documentUploads'
import DocumentMeter from '../components/DocumentMeter'
import SelectionRail from '../components/SelectionRail'
import api, { getErrorMessage } from '../services/api'
import { confirmDialog } from '../services/dialogs'
import './DocumentEditor.css'

const LIMIT = 100000
const emptyDocument = () => ({
  id: null,
  title: '',
  text: '',
  original_text: '',
  source_name: 'Pasted document',
  revision: null,
  warnings: [],
})
const fingerprint = value => JSON.stringify([value.title, value.text])
const blank = fingerprint(emptyDocument())
const characterCount = value => Array.from(value).length
function recoveryFor(owner, params) {
  try {
    const item = JSON.parse(sessionStorage.getItem(`plainsight.editor.${owner}`))
    const doc = item?.document
    if (item?.owner !== owner || Date.now() - item.at > 7 * 86400000 || params.get('analysis')) return null
    if (params.get('document') && String(doc?.id) !== params.get('document')) return null
    if (!doc || !['title', 'text', 'original_text'].every(key => typeof doc[key] === 'string')) return null
    if (
      characterCount(doc.title) > 200 ||
      characterCount(doc.text) > LIMIT ||
      characterCount(doc.original_text) > LIMIT
    )
      return null
    if (
      doc.id !== null &&
      (!Number.isSafeInteger(doc.id) || doc.id < 1 || !Number.isSafeInteger(doc.revision) || doc.revision < 1)
    )
      return null
    if (
      typeof doc.source_name !== 'string' ||
      doc.source_name.length > 255 ||
      !Array.isArray(doc.warnings) ||
      !doc.warnings.every(value => typeof value === 'string')
    )
      return null
    if (typeof item.saved !== 'string' || item.saved.length > LIMIT * 3) return null
    return item
  } catch {
    return null
  }
}

export default function DocumentEditor() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [recovered] = useState(() => recoveryFor(user.id, params))
  const [document, setDocument] = useState(() => recovered?.document || emptyDocument())
  const [active, setActive] = useState(!!recovered)
  const [saved, setSaved] = useState(recovered?.saved || blank)
  const [library, setLibrary] = useState(null)
  const [libraryError, setLibraryError] = useState('')
  const [reload, setReload] = useState(0)
  const [paste, setPaste] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(recovered ? 'Recovered your unsaved edits from this tab.' : '')
  const [review, setReview] = useState(null)
  const [undo, setUndo] = useState(null)
  const [tab, setTab] = useState('edit')
  const request = useRef(null),
    textarea = useRef(null),
    live = useRef(true),
    state = useRef({})
  const loaded = useRef(recovered?.document?.id || null),
    confirming = useRef(false)
  const tabs = useRef([]),
    prefix = useId()
  const queryDocument = params.get('document'),
    queryAnalysis = params.get('analysis')
  const dirty = active && fingerprint(document) !== saved
  const stale = !!review && review.text !== document.text
  const characters = characterCount(document.text)
  const valid =
    active &&
    !!document.title.trim() &&
    characterCount(document.title) <= 200 &&
    !!document.text.trim() &&
    characters <= LIMIT
  state.current = { document, saved, dirty, busy }

  function backup() {
    try {
      if (!state.current.dirty) {
        sessionStorage.removeItem(`plainsight.editor.${user.id}`)
        return
      }
      sessionStorage.setItem(
        `plainsight.editor.${user.id}`,
        JSON.stringify({ owner: user.id, document: state.current.document, saved: state.current.saved, at: Date.now() })
      )
    } catch {
      /* Save remains available when tab storage is unavailable. */
    }
  }
  useEffect(() => {
    live.current = true
    const unload = event => {
      backup()
      if (state.current.dirty) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    const navigation = async event => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (
        !state.current.dirty ||
        !link ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return
      const target = new URL(link.href, window.location.href)
      if (
        target.href === window.location.href ||
        (target.pathname === window.location.pathname && target.search === window.location.search && target.hash)
      )
        return
      event.preventDefault()
      event.stopPropagation()
      if (confirming.current) return
      confirming.current = true
      const leave = await confirmDialog(
        'Leave the editor with unsaved changes? Your latest edits are backed up in this tab. Save to keep them in your account.'
      )
      confirming.current = false
      if (leave && live.current) {
        backup()
        if (target.origin === window.location.origin) navigate(target.pathname + target.search + target.hash)
        else window.location.assign(target.href)
      }
    }
    window.addEventListener('beforeunload', unload)
    window.addEventListener('session:ending', backup)
    window.document.addEventListener('click', navigation, true)
    return () => {
      backup()
      live.current = false
      request.current?.abort()
      request.current = null
      window.removeEventListener('beforeunload', unload)
      window.removeEventListener('session:ending', backup)
      window.document.removeEventListener('click', navigation, true)
    }
  }, [user.id, navigate])
  useEffect(() => {
    const timer = setTimeout(backup, 300)
    return () => clearTimeout(timer)
  }, [document, saved, active])
  useEffect(() => {
    const controller = new AbortController()
    api
      .get('/edited-documents', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setLibrary(data)
          setLibraryError('')
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) setLibraryError(getErrorMessage(err, 'Could not load saved documents.'))
      })
    return () => controller.abort()
  }, [reload, user.id])

  function begin(kind) {
    if (request.current) return null
    const controller = new AbortController()
    request.current = controller
    setBusy(kind)
    setError('')
    setNotice('')
    return controller
  }
  function finish(controller) {
    if (request.current === controller && live.current) {
      request.current = null
      setBusy('')
    }
  }
  function current(controller) {
    return live.current && request.current === controller && !controller.signal.aborted
  }
  function install(data, isSaved = false) {
    const value = { ...emptyDocument(), ...data }
    setDocument(value)
    setActive(true)
    setReview(null)
    setUndo(null)
    setTab('edit')
    setSaved(isSaved ? fingerprint(value) : blank)
    loaded.current = value.id
  }
  async function canReplace() {
    return (
      !state.current.dirty ||
      (await confirmDialog(
        'Replace the current document and discard its unsaved edits? Save or download your changes first if you want to keep them.'
      ))
    )
  }
  async function openDocument(id, fromUrl = false) {
    if (!fromUrl && !(await canReplace())) return
    const controller = begin('opening')
    if (!controller) return
    try {
      const { data } = await api.get(`/edited-documents/${id}`, { signal: controller.signal })
      if (current(controller)) {
        install(data, true)
        setParams({ document: String(data.id) }, { replace: true })
      }
    } catch (err) {
      if (current(controller)) setError(getErrorMessage(err, 'Could not open this document.'))
    } finally {
      finish(controller)
    }
  }
  useEffect(() => {
    if (queryDocument && loaded.current !== Number(queryDocument)) {
      if (!/^[1-9]\d*$/.test(queryDocument)) {
        setError('Invalid saved document.')
        return
      }
      openDocument(queryDocument, true)
    } else if (queryAnalysis) {
      if (!/^[1-9]\d*$/.test(queryAnalysis)) {
        setError('Invalid analysis.')
        return
      }
      const controller = begin('opening')
      if (!controller) return
      api
        .get(`/analyses/${queryAnalysis}/source`, { signal: controller.signal })
        .then(async ({ data: source }) => {
          const { data: analysis } = await api.get(`/analyses/${queryAnalysis}`, { signal: controller.signal })
          if (current(controller)) {
            install({
              title: (analysis.file_name || 'Imported agreement').replace(/\.[^.]+$/, '').slice(0, 200),
              text: source.text,
              original_text: source.text,
              source_name: analysis.file_name,
              warnings: source.extraction?.warnings || [],
            })
            setParams({}, { replace: true })
            setNotice('The original extracted wording is ready to edit. Your analysis report stays unchanged.')
          }
        })
        .catch(err => {
          if (current(controller)) setError(getErrorMessage(err, 'Could not open this analysis source.'))
        })
        .finally(() => finish(controller))
    }
  }, [queryDocument, queryAnalysis])

  async function upload(file) {
    if (!file || busy || !(await canReplace())) return
    if (file.size > 10 * 1024 * 1024) {
      setError('Choose a file smaller than 10 MB.')
      return
    }
    const controller = begin('uploading')
    if (!controller) return
    try {
      let path = '/document-editor/import'
      let body
      if (directDocumentUploads) {
        body = { ticket: await uploadDocumentToStorage(file, controller.signal) }
        path = '/document-editor/import-stored-upload'
      } else {
        body = new FormData()
        body.append('file', file)
      }
      const { data } = await api.post(path, body, { signal: controller.signal, timeout: 120000 })
      if (current(controller)) {
        install(data)
        setParams({}, { replace: true })
        setNotice('Document imported. Check the extracted wording before requesting suggestions.')
      }
    } catch (err) {
      if (current(controller))
        setError(getErrorMessage(err, 'Could not read this file. Your current document is preserved.'))
    } finally {
      finish(controller)
    }
  }
  async function usePaste() {
    if (!paste.trim()) return
    if (characterCount(paste) > LIMIT) {
      setError('Pasted text exceeds 100,000 characters. Shorten it before importing.')
      return
    }
    if (!(await canReplace())) return
    install({ title: 'Untitled document', text: paste, original_text: paste })
    setPaste('')
    setParams({}, { replace: true })
    setError('')
    setNotice('Your text is ready to edit.')
  }
  async function saveDocument() {
    if (!valid) return
    const controller = begin('saving')
    if (!controller) return
    const value = state.current.document
    try {
      const payload = { title: value.title, text: value.text }
      const { data } = value.id
        ? await api.put(
            `/edited-documents/${value.id}`,
            { ...payload, expected_revision: value.revision },
            { signal: controller.signal }
          )
        : await api.post(
            '/edited-documents',
            {
              ...payload,
              original_text: value.original_text || value.text,
              source_name: value.source_name || 'Pasted document',
              warnings: (value.warnings || []).slice(0, 10).map(item => String(item).slice(0, 500)),
            },
            { signal: controller.signal }
          )
      if (current(controller)) {
        setDocument(data)
        setSaved(fingerprint(data))
        loaded.current = data.id
        setReload(value => value + 1)
        setNotice('Saved privately to your account.')
      }
    } catch (err) {
      if (current(controller)) setError(getErrorMessage(err, 'Could not save. Your edits are still in the editor.'))
    } finally {
      finish(controller)
    }
  }
  async function suggestions() {
    const controller = begin('reviewing')
    if (!controller) return
    const text = state.current.document.text
    try {
      const { data } = await api.post(
        '/document-editor/suggestions',
        { text },
        { signal: controller.signal, timeout: 150000 }
      )
      if (current(controller)) {
        setReview({ ...data, text })
        setTab('review')
        setNotice('Review the suggested changes before applying them.')
      }
    } catch (err) {
      if (current(controller))
        setError(getErrorMessage(err, 'Could not review the document. Your edits are preserved.'))
    } finally {
      finish(controller)
    }
  }
  async function download(format) {
    if (!valid) return
    const controller = begin('downloading')
    if (!controller) return
    const value = state.current.document
    try {
      const { data } = await api.post(
        '/document-editor/export',
        { title: value.title, text: value.text, format },
        { signal: controller.signal, responseType: 'blob' }
      )
      if (!current(controller)) return
      const url = URL.createObjectURL(data),
        link = window.document.createElement('a')
      link.href = url
      link.download = (value.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').slice(0, 100) || 'document') + '.' + format
      window.document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
      setNotice('Download ready. It contains your current wording with a simple document layout.')
    } catch (err) {
      if (current(controller)) {
        if (err.response?.data instanceof Blob) {
          try {
            err.response.data = JSON.parse(await err.response.data.text())
          } catch {
            /* use fallback */
          }
        }
        setError(getErrorMessage(err, 'Could not download. Your document is preserved.'))
      }
    } finally {
      finish(controller)
    }
  }
  async function removeDocument() {
    if (
      !document.id ||
      !(await confirmDialog(
        'Permanently delete this saved document and discard any unsaved edits? This cannot be undone.'
      ))
    )
      return
    const controller = begin('deleting')
    if (!controller) return
    try {
      await api.delete(`/edited-documents/${document.id}`, { signal: controller.signal })
      if (current(controller)) {
        setDocument(emptyDocument())
        setSaved(blank)
        setActive(false)
        setReview(null)
        loaded.current = null
        setParams({}, { replace: true })
        setReload(n => n + 1)
        setNotice('Document deleted.')
      }
    } catch (err) {
      if (current(controller)) setError(getErrorMessage(err, 'Could not delete this document.'))
    } finally {
      finish(controller)
    }
  }
  function editText(text) {
    setDocument(value => ({ ...value, text }))
    setUndo(null)
  }
  function locate(item) {
    setTab('edit')
    requestAnimationFrame(() => {
      textarea.current?.focus()
      textarea.current?.setSelectionRange(item.start, item.end)
      textarea.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
  }
  async function applySuggestion(item) {
    if (busy || stale || !item.replacement || document.text.slice(item.start, item.end) !== item.original) return
    if (
      item.changes_terms &&
      !(await confirmDialog(
        'Apply this suggested change? It may change rights, obligations, dates, amounts or details still to be agreed. Check the proposed wording before continuing.'
      ))
    )
      return
    const before = state.current.document.text
    // Recheck after the confirmation: a stale response must never overwrite newer text.
    if (before !== review.text || before.slice(item.start, item.end) !== item.original) {
      setError('The wording changed. Review the current text again before applying suggestions.')
      return
    }
    const after = before.slice(0, item.start) + item.replacement + before.slice(item.end)
    if (characterCount(after) > LIMIT) {
      setError('This change would exceed the document length limit.')
      return
    }
    setDocument(value => ({ ...value, text: after }))
    setUndo({ before, after })
    setTab('edit')
    setNotice('Suggestion applied. Review the updated document; other suggestions need a fresh review.')
  }
  function newDocument() {
    canReplace().then(ok => {
      if (ok && live.current) {
        setDocument(emptyDocument())
        setSaved(blank)
        setActive(false)
        setReview(null)
        setUndo(null)
        loaded.current = null
        setParams({}, { replace: true })
        setNotice('')
        setError('')
      }
    })
  }
  const libraryLoading = library === null && !libraryError
  const status = {
    uploading: 'Reading your document…',
    opening: 'Opening your document…',
    saving: 'Saving your changes…',
    reviewing: 'Reviewing the wording and checking suggestions…',
    downloading: 'Preparing your download…',
    deleting: 'Deleting your document…',
  }[busy]
  const words = document.text.trim() ? document.text.trim().split(/\s+/).length : 0
  return (
    <div className="page-container document-editor-page">
      <Link to="/analyse" className="back-link">
        ← Analyse options
      </Link>
      <PageIntro
        eyebrow="A clearer agreement, in your words"
        title="Improve your document"
        description="Upload an agreement, explore improvements and make the wording your own."
      >
        <PressButton className="btn btn--ghost btn--sm" disabled={!!busy} onClick={newDocument}>
          New document
        </PressButton>
      </PageIntro>
      <div className="card document-editor-library">
        <label className="label" htmlFor={libraryLoading ? undefined : `${prefix}-saved`}>
          Your saved documents
        </label>
        {libraryLoading ? (
          <>
            <SkeletonStatus>Loading saved documents…</SkeletonStatus>
            <SkeletonBlock width="min(100%, 24rem)" height="2.75em" />
          </>
        ) : (
          <select
            id={`${prefix}-saved`}
            className="input"
            value={document.id || ''}
            disabled={!!busy}
            onChange={event => {
              if (event.target.value) openDocument(event.target.value)
            }}
          >
            <option value="">Choose a saved document…</option>
            {library?.map(item => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        )}
        {document.id && (
          <PressButton className="btn btn--danger-ghost btn--sm" disabled={!!busy} onClick={removeDocument}>
            Delete
          </PressButton>
        )}
        {libraryError && (
          <p className="alert alert--error" role="alert">
            {libraryError}{' '}
            <PressButton className="btn btn--ghost btn--sm" onClick={() => setReload(n => n + 1)}>
              Retry
            </PressButton>
          </p>
        )}
      </div>
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {active && characters > LIMIT && (
        <p className="alert alert--error" role="alert">
          The document exceeds 100,000 characters. Shorten it before saving, reviewing or downloading.
        </p>
      )}
      {notice && (
        <p className="document-editor-notice" role="status">
          {notice}
        </p>
      )}
      <details className="card document-editor-import" open={!active}>
        <summary>{active ? 'Import another document' : 'Start with your document'}</summary>
        <div
          className="document-editor-upload"
          onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault()
            if (!busy) upload(event.dataTransfer.files[0])
          }}
        >
          <label htmlFor={`${prefix}-upload`}>Upload PDF, DOCX or TXT</label>
          <input
            id={`${prefix}-upload`}
            type="file"
            accept=".pdf,.docx,.txt"
            disabled={!!busy}
            onChange={event => {
              upload(event.target.files[0])
              event.target.value = ''
            }}
          />
          <p className="form-hint">
            Choose a file or drop it here. Up to 10 MB. Scanned PDFs use the existing OCR limits.
          </p>
        </div>
        <details className="document-editor-paste">
          <summary>Or paste your document</summary>
          <label className="label" htmlFor={`${prefix}-paste`}>
            Document text
          </label>
          <textarea
            id={`${prefix}-paste`}
            className="textarea"
            maxLength={LIMIT * 2}
            value={paste}
            disabled={!!busy}
            onChange={event => setPaste(event.target.value)}
            rows={7}
          />
          <PressButton className="btn btn--ghost" disabled={!!busy || !paste.trim()} onClick={usePaste}>
            Use this text
          </PressButton>
        </details>
      </details>
      <p className="form-hint document-editor-format-note">
        Editing uses extracted text. Original page layout, images and signatures are not preserved. Check tables and
        scanned wording against your original file.
      </p>
      {busy && (
        <div className="document-editor-progress" role="status">
          <span className="spinner" aria-hidden="true" />
          {status}
          {!['saving', 'deleting'].includes(busy) && (
            <PressButton
              className="btn btn--ghost btn--sm"
              onClick={() => {
                request.current?.abort()
                request.current = null
                setBusy('')
                setNotice('Cancelled. Your current document is preserved.')
              }}
            >
              Cancel
            </PressButton>
          )}
        </div>
      )}
      {!active && (busy === 'opening' || busy === 'uploading') && (
        <LoadingSkeleton className="card" layout="document" label={null} />
      )}
      {active && (
        <>
          <div className="document-editor-toolbar">
            <span className="document-editor-state" role="status">
              {dirty ? 'Unsaved changes' : 'Saved'} · {words.toLocaleString()} words
            </span>
            <div>
              <PressButton className="btn btn--primary" disabled={!!busy || !valid || !dirty} onClick={saveDocument}>
                Save document
              </PressButton>
              <PressButton className="btn btn--ghost" disabled={!!busy || !valid} onClick={() => download('docx')}>
                Download Word
              </PressButton>
              <PressButton className="btn btn--ghost" disabled={!!busy || !valid} onClick={() => download('txt')}>
                Download TXT
              </PressButton>
            </div>
          </div>
          <p className="form-hint">
            Unsaved edits are backed up in this browser tab when storage is available. Save to keep them privately in
            your account.
          </p>
          <SelectionRail
            className="document-editor-tabs"
            activeSelector='[aria-selected="true"]'
            role="tablist"
            aria-label="Document workspace"
            onKeyDown={event => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const next =
                event.key === 'Home' ? 'edit' : event.key === 'End' ? 'review' : tab === 'edit' ? 'review' : 'edit'
              setTab(next)
              tabs.current[next === 'edit' ? 0 : 1]?.focus()
            }}
          >
            {['edit', 'review'].map((value, i) => (
              <PressButton
                key={value}
                ref={node => {
                  tabs.current[i] = node
                }}
                role="tab"
                id={`${prefix}-${value}-tab`}
                aria-controls={`${prefix}-${value}-panel`}
                aria-selected={tab === value}
                tabIndex={tab === value ? 0 : -1}
                onClick={() => setTab(value)}
              >
                {value === 'edit' ? 'Edit text' : `Suggestions${review ? ` (${review.suggestions.length})` : ''}`}
              </PressButton>
            ))}
          </SelectionRail>
          <div className="document-editor-workspace">
            <section
              role="tabpanel"
              className="card document-editor-pane document-editor-writing"
              id={`${prefix}-edit-panel`}
              aria-labelledby={`${prefix}-edit-tab`}
              data-active={tab === 'edit'}
            >
              <label className="label" htmlFor={`${prefix}-title`}>
                Document title
              </label>
              <input
                id={`${prefix}-title`}
                className="input"
                value={document.title}
                maxLength={400}
                readOnly={!!busy}
                onChange={event => setDocument(value => ({ ...value, title: event.target.value }))}
              />
              <label className="label" htmlFor={`${prefix}-text`}>
                Your document
              </label>
              <textarea
                ref={textarea}
                id={`${prefix}-text`}
                className="textarea document-editor-text"
                value={document.text}
                readOnly={!!busy}
                maxLength={LIMIT * 2}
                spellCheck
                onChange={event => editText(event.target.value)}
              />
              <div className="document-editor-writing-footer">
                <DocumentMeter value={characters} />
                {undo && (
                  <PressButton
                    className="btn btn--ghost btn--sm"
                    disabled={!!busy || undo.after !== document.text}
                    onClick={() => {
                      setDocument(value => ({ ...value, text: undo.before }))
                      setUndo(null)
                      setNotice('Suggestion undone.')
                    }}
                  >
                    Undo suggestion
                  </PressButton>
                )}
              </div>
              {document.warnings?.length > 0 && (
                <details className="document-editor-original">
                  <summary>Import notes</summary>
                  <ul>
                    {document.warnings.map((warning, i) => (
                      <li key={i}>{warning}</li>
                    ))}
                  </ul>
                </details>
              )}
              {document.original_text && (
                <details className="document-editor-original">
                  <summary>Original extracted wording</summary>
                  <pre>{document.original_text}</pre>
                </details>
              )}
            </section>
            <section
              role="tabpanel"
              className="card document-editor-pane document-editor-review"
              id={`${prefix}-review-panel`}
              aria-labelledby={`${prefix}-review-tab`}
              data-active={tab === 'review'}
            >
              <h2>Suggested improvements</h2>
              <p>
                Suggestions are optional. Review changes to rights, obligations and commercial terms before using them.
              </p>
              <PressButton
                className="btn btn--primary"
                disabled={!!busy || characterCount(document.text.trim()) < 50 || characters > LIMIT}
                onClick={suggestions}
              >
                {review ? 'Review current text again' : 'Get suggestions'}
              </PressButton>
              {review && (
                <>
                  <span className="ai-badge" data-method={review.method === 'ai' ? 'ai' : 'rules'}>
                    {review.method === 'ai' ? '✦ AI suggestions' : 'Built-in checks'}
                  </span>
                  <p className="form-hint">{review.message}</p>
                  {stale && (
                    <p className="alert document-editor-stale" role="status">
                      The text changed after this review. Review it again before applying more suggestions.
                    </p>
                  )}
                  {!review.suggestions.length && (
                    <p className="document-editor-empty">
                      No confirmed suggestions from this review. This does not mean the agreement is complete or legally
                      approved.
                    </p>
                  )}
                  <ol className="document-editor-suggestions">
                    {review.suggestions.map((item, index) => (
                      <li key={index}>
                        <h3>{item.title}</h3>
                        <p>{item.reason}</p>
                        <details open>
                          <summary>Current wording</summary>
                          <blockquote>{item.original}</blockquote>
                        </details>
                        {item.replacement && (
                          <>
                            <strong className="label">Suggested wording</strong>
                            <blockquote className="document-editor-proposal">{item.replacement}</blockquote>
                            {item.changes_terms && (
                              <p className="document-editor-term-note">
                                This may change agreed terms or introduce a detail that needs confirmation.
                              </p>
                            )}
                          </>
                        )}
                        <div className="document-editor-suggestion-actions">
                          <PressButton
                            className="btn btn--ghost btn--sm"
                            disabled={!!busy || stale}
                            onClick={() => locate(item)}
                          >
                            Find passage
                          </PressButton>
                          {item.replacement && (
                            <PressButton
                              className="btn btn--primary btn--sm"
                              disabled={!!busy || stale}
                              onClick={() => applySuggestion(item)}
                            >
                              Apply suggestion
                            </PressButton>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
