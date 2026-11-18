import PressButton from '../../components/PressButton'
import DocumentMeter from '../../components/DocumentMeter'
import { LIMIT } from './editorDocument'

/** "Edit text" tab: title, the document text, undo for the last suggestion and import notes. */
export default function WritingPane({
  prefix,
  visible,
  document,
  busy,
  characters,
  undo,
  textareaRef,
  onTitleChange,
  onTextChange,
  onUndo,
}) {
  return (
    <section
      role="tabpanel"
      className="card document-editor-pane document-editor-writing"
      id={`${prefix}-edit-panel`}
      aria-labelledby={`${prefix}-edit-tab`}
      data-active={visible}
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
        onChange={event => onTitleChange(event.target.value)}
      />
      <label className="label" htmlFor={`${prefix}-text`}>
        Your document
      </label>
      <textarea
        ref={textareaRef}
        id={`${prefix}-text`}
        className="textarea document-editor-text"
        value={document.text}
        readOnly={!!busy}
        maxLength={LIMIT * 2}
        spellCheck
        onChange={event => onTextChange(event.target.value)}
      />
      <div className="document-editor-writing-footer">
        <DocumentMeter value={characters} />
        {undo && (
          <PressButton
            className="btn btn--ghost btn--sm"
            disabled={!!busy || undo.after !== document.text}
            onClick={onUndo}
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
  )
}
