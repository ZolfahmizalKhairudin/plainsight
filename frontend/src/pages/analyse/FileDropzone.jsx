import PressButton from '../../components/PressButton'
import Icon from '../../components/Icon'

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
          <Icon name="file" size={20} style={{ color: 'var(--success)' }} />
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
            <Icon name="upload" size={32} />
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
