import PressButton from '../../components/PressButton'
import { SkeletonBlock, SkeletonStatus } from '../../components/LoadingSkeleton'

/** Picker for saved documents, with delete and a retry if the list failed to load. */
export default function DocumentLibrary({
  prefix,
  loading,
  library,
  documentId,
  busy,
  error,
  onOpen,
  onDelete,
  onRetry,
}) {
  return (
    <div className="card document-editor-library">
      <label className="label" htmlFor={loading ? undefined : `${prefix}-saved`}>
        Your saved documents
      </label>
      {loading ? (
        <>
          <SkeletonStatus>Loading saved documents…</SkeletonStatus>
          <SkeletonBlock width="min(100%, 24rem)" height="2.75em" />
        </>
      ) : (
        <select
          id={`${prefix}-saved`}
          className="input"
          value={documentId || ''}
          disabled={!!busy}
          onChange={event => {
            if (event.target.value) onOpen(event.target.value)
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
      {documentId && (
        <PressButton className="btn btn--danger-ghost btn--sm" disabled={!!busy} onClick={onDelete}>
          Delete
        </PressButton>
      )}
      {error && (
        <p className="alert alert--error" role="alert">
          {error}{' '}
          <PressButton className="btn btn--ghost btn--sm" onClick={onRetry}>
            Retry
          </PressButton>
        </p>
      )}
    </div>
  )
}
