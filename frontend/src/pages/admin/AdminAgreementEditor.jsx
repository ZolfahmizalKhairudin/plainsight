import PressButton from '../../components/PressButton'
import { confirmDialog as psConfirmDialog } from '../../services/dialogs'
import { useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../../services/api'

export default function AdminAgreementEditor({ id, onSaved, onCancel, onDirty }) {
  const [document, setDocument] = useState(null)
  const [version, setVersion] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef(null)
  useEffect(() => {
    const request = new AbortController()
    controller.current = request
    api
      .get(`/admin/agreements/${id}/edit`, { signal: request.signal })
      .then(({ data }) => {
        if (!request.signal.aborted) {
          setDocument(data.document)
          setVersion(data.version)
        }
      })
      .catch(e => {
        if (!request.signal.aborted) setError(getErrorMessage(e, 'Could not open agreement editor.'))
      })
    return () => request.abort()
  }, [id])
  useEffect(() => {
    const warn = event => {
      if (dirty) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function change(next) {
    setDocument(next)
    setDirty(true)
    onDirty(true)
  }
  async function cancel() {
    if (!dirty || (await psConfirmDialog('Discard unsaved agreement changes?'))) {
      onDirty(false)
      onCancel()
    }
  }
  async function save(event) {
    event.preventDefault()
    if (busy || !document) return
    if (!document.title.trim() || document.sections.some(s => !s.heading.trim() || !s.body.trim())) {
      setError('Enter a title and complete every section before saving.')
      return
    }
    if (
      !(await psConfirmDialog('Save these changes to the userâ€™s agreement? The owner will see the updated version.'))
    )
      return
    setBusy(true)
    setError('')
    const request = controller.current
    try {
      await api.put(`/admin/agreements/${id}/edit`, { document, version }, { signal: request.signal })
      if (!request.signal.aborted) {
        setDirty(false)
        onDirty(false)
        onSaved()
      }
    } catch (e) {
      if (!request.signal.aborted) setError(getErrorMessage(e, 'Could not save agreement changes.'))
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }
  return (
    <form className="card admin-agreements__editor" onSubmit={save}>
      <p className="refresh-eyebrow">Administration · Editable draft</p>
      <h2 className="card-title">Edit saved agreement</h2>
      <p style={{ margin: '12px 0 20px', color: 'var(--ink-2)' }}>
        Changes update the owner&rsquo;s saved agreement. The original brief, owner and AI suggestions are preserved.
      </p>
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {!document && !error && <p role="status">Opening editorâ€¦</p>}
      {document && (
        <fieldset disabled={busy} style={{ border: 0, padding: 0, minWidth: 0 }}>
          <div className="form-group">
            <label className="label" htmlFor="admin-draft-title">
              Agreement title
            </label>
            <input
              className="input"
              id="admin-draft-title"
              required
              maxLength={200}
              value={document.title}
              onChange={e => change({ ...document, title: e.target.value })}
            />
          </div>
          {document.sections.map((section, index) => (
            <div key={index} style={{ borderTop: '1px solid var(--border)', paddingTop: 20, marginTop: 20 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <strong>Section {index + 1}</strong>
                <PressButton
                  type="button"
                  className="btn btn--danger-ghost btn--sm"
                  disabled={document.sections.length === 1}
                  onClick={async () => {
                    if (await psConfirmDialog('Remove this section?'))
                      change({ ...document, sections: document.sections.filter((_, i) => i !== index) })
                  }}
                >
                  Remove section
                </PressButton>
              </div>
              <div className="form-group">
                <label className="label" htmlFor={`admin-heading-${index}`}>
                  Heading
                </label>
                <input
                  className="input"
                  id={`admin-heading-${index}`}
                  required
                  maxLength={150}
                  value={section.heading}
                  onChange={e =>
                    change({
                      ...document,
                      sections: document.sections.map((s, i) => (i === index ? { ...s, heading: e.target.value } : s)),
                    })
                  }
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor={`admin-body-${index}`}>
                  Clause text
                </label>
                <textarea
                  className="input"
                  id={`admin-body-${index}`}
                  required
                  maxLength={5000}
                  rows={6}
                  style={{ resize: 'vertical' }}
                  value={section.body}
                  onChange={e =>
                    change({
                      ...document,
                      sections: document.sections.map((s, i) => (i === index ? { ...s, body: e.target.value } : s)),
                    })
                  }
                />
              </div>
            </div>
          ))}
          <PressButton
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={document.sections.length >= 30}
            onClick={() =>
              change({
                ...document,
                sections: [...document.sections, { heading: 'Additional terms', body: '[Enter terms here]' }],
              })
            }
          >
            Add section
          </PressButton>
        </fieldset>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
        {document && (
          <PressButton type="submit" className="btn btn--primary" disabled={busy || !dirty}>
            {busy ? 'Savingâ€¦' : 'Save changes'}
          </PressButton>
        )}
        <PressButton type="button" className="btn btn--ghost" disabled={busy} onClick={cancel}>
          Cancel
        </PressButton>
      </div>
    </form>
  )
}
