import PressButton from '../../components/PressButton'
import { LIMIT } from './editorDocument'

/** "Start with your document": upload or drop a file, or paste text. */
export default function ImportPanel({ prefix, active, busy, paste, onPasteChange, onUsePaste, onUpload }) {
  return (
    <details className="card document-editor-import" open={!active}>
      <summary>{active ? 'Import another document' : 'Start with your document'}</summary>
      <div
        className="document-editor-upload"
        onDragOver={event => event.preventDefault()}
        onDrop={event => {
          event.preventDefault()
          if (!busy) onUpload(event.dataTransfer.files[0])
        }}
      >
        <label htmlFor={`${prefix}-upload`}>Upload PDF, DOCX or TXT</label>
        <input
          id={`${prefix}-upload`}
          type="file"
          accept=".pdf,.docx,.txt"
          disabled={!!busy}
          onChange={event => {
            onUpload(event.target.files[0])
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
          onChange={event => onPasteChange(event.target.value)}
          rows={7}
        />
        <PressButton className="btn btn--ghost" disabled={!!busy || !paste.trim()} onClick={onUsePaste}>
          Use this text
        </PressButton>
      </details>
    </details>
  )
}
