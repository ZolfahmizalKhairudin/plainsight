import PressButton from './PressButton'
import LoadingSkeleton from './LoadingSkeleton'
import { useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../services/api'

export default function SourceViewer({ analysisId, admin, finding, onClose }) {
  const dialog = useRef(null),
    marked = useRef(null)
  const [source, setSource] = useState(null),
    [error, setError] = useState(''),
    [match, setMatch] = useState(0)
  useEffect(() => {
    const element = dialog.current
    const previous = document.activeElement
    element.showModal()
    return () => {
      element.close()
      previous?.focus?.()
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    setSource(null)
    setMatch(0)
    api
      .get(`${admin ? '/admin' : ''}/analyses/${analysisId}/source`, { signal: controller.signal })
      .then(({ data }) => setSource(data))
      .catch(error => {
        if (!controller.signal.aborted) setError(getErrorMessage(error, 'Could not load source text.'))
      })
    return () => controller.abort()
  }, [analysisId, admin])
  const evidence = source?.flags.find(flag => flag.id === finding?.id)?.evidence || finding?.evidence
  const locations = evidence?.matches || (evidence ? [evidence] : [])
  const selected = locations[match]
  // Server offsets use Unicode code points; JS slice normally uses UTF-16 units.
  const characters = Array.from(source?.text || '')
  const text = characters.join('')
  const page = source?.extraction?.pages?.find(
    page => selected && selected.start >= page.start && selected.start < page.end
  )
  useEffect(() => {
    if (source && finding) marked.current?.scrollIntoView({ block: 'center' })
  }, [source, finding, match])
  return (
    <dialog
      ref={dialog}
      className="source-dialog"
      aria-labelledby="source-title"
      onCancel={onClose}
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="source-dialog__head">
        <div>
          <h2 id="source-title">Original wording</h2>
          <p>
            {finding?.title || 'Extracted document text'}
            {page ? ` · Page ${page.number}${page.method === 'ocr' ? ' · OCR' : ''}` : ''}
          </p>
        </div>
        <PressButton
          type="button"
          className="btn btn--ghost ps-window-close"
          onClick={onClose}
          autoFocus
          aria-label="Close original wording"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </PressButton>
      </div>
      <div className="source-dialog__content">
        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}
        {!source && !error && <LoadingSkeleton layout="document" label="Loading the source…" />}
        {source && (
          <>
            <p className="form-hint">
              Extracted text used in this review. Check it against the original, especially for OCR or tables. A
              highlight confirms matching words, not the interpretation.
            </p>
            {locations.length > 1 && (
              <div className="source-match-controls">
                <span>
                  Match {match + 1} of {locations.length}
                </span>
                <PressButton className="btn btn--ghost btn--sm" disabled={!match} onClick={() => setMatch(v => v - 1)}>
                  Previous match
                </PressButton>
                <PressButton
                  className="btn btn--ghost btn--sm"
                  disabled={match === locations.length - 1}
                  onClick={() => setMatch(v => v + 1)}
                >
                  Next match
                </PressButton>
              </div>
            )}
            {finding && !selected && (
              <p role="status">This excerpt cannot be located in the stored source. Review the document manually.</p>
            )}
            <div className="source-text" tabIndex={0} role="region" aria-label="Full extracted document">
              {selected ? (
                <>
                  {characters.slice(0, selected.start).join('')}
                  <mark ref={marked}>{characters.slice(selected.start, selected.end).join('')}</mark>
                  {characters.slice(selected.end).join('')}
                </>
              ) : (
                text
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
