import PressButton from '../../components/PressButton'

const formatBytes = b =>
  b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB'

/** Drop area and file picker for the document to analyse. */
export default function FileDropzone({ file, dragOver, loading, onDragChange, onDrop, onChoose, onRemove }) {
  return (
    <div
      className={`dropzone${file ? ' dropzone--filled' : ''}${dragOver ? ' dropzone--over' : ''}`}
      onDragOver={e => {
        e.preventDefault()
        onDragChange(true)
      }}
      onDragLeave={() => onDragChange(false)}
      onDrop={onDrop}
      role="button"
      tabIndex={loading ? -1 : 0}
      aria-disabled={loading}
      aria-label="Choose a contract file"
      onKeyDown={e => {
        if (e.target === e.currentTarget && ['Enter', ' '].includes(e.key)) {
          e.preventDefault()
          document.getElementById('fileInput').click()
        }
      }}
      onClick={e => {
        if (e.target.id !== 'fileInput') document.getElementById('fileInput').click()
      }}
    >
      <input
        className="dropzone__input"
        type="file"
        disabled={loading}
        id="fileInput"
        aria-label="Contract file"
        accept=".pdf,.txt,.docx"
        onChange={e => {
          onChoose(e.target.files[0])
          e.target.value = ''
        }}
      />
      {file ? (
        <div className="dropzone__selected">
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="var(--success)"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <span>
            {file.name} ({formatBytes(file.size)})
          </span>
          <PressButton
            type="button"
            disabled={loading}
            className="link-btn"
            onClick={e => {
              e.stopPropagation()
              onRemove()
            }}
          >
            Remove
          </PressButton>
        </div>
      ) : (
        <div className="dropzone__body">
          <div className="dropzone__icon">
            <svg
              viewBox="0 0 24 24"
              width="32"
              height="32"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p className="dropzone__title">Drag & drop your contract here</p>
          <p className="dropzone__sub">
            or <span className="link-btn">choose a file</span>
          </p>
          <p className="dropzone__meta">PDF, scanned PDF, DOCX or TXT · Max 10 MB</p>
        </div>
      )}
    </div>
  )
}
