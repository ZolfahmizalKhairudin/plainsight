import PressButton from '../../components/PressButton'
import { SkeletonBlock, SkeletonStatus } from '../../components/LoadingSkeleton'
import { confirmDialog } from '../../services/dialogs'

/** Saved-draft picker, save state and the draft-recovery status line. */
export default function SavedDrafts({ saved, loading, draftId, dirty, busy, checkpoint, onOpen }) {
  return (
    <div className="agreement-library">
      <div className="agreement-library__row">
        <label htmlFor={loading ? undefined : 'saved-agreements'}>Your saved drafts</label>
        {loading ? (
          <>
            <SkeletonStatus>Loading saved drafts…</SkeletonStatus>
            <SkeletonBlock height="2.75em" />
          </>
        ) : (
          <select
            id="saved-agreements"
            className="input"
            value={draftId || ''}
            onChange={e => onOpen(e.target.value)}
            disabled={!!busy || !checkpoint.ready}
          >
            <option value="">Choose a saved draft…</option>
            {saved?.map(item => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        )}
        <span className={dirty ? 'agreement-save-state agreement-save-state--dirty' : 'agreement-save-state'}>
          {dirty ? 'Recovery only · not in History' : draftId ? 'Saved' : 'New draft'}
        </span>
      </div>
      <div className="recovery-state agreement-library__recovery" role="status">
        <span>
          {!checkpoint.ready
            ? 'Checking draft recovery…'
            : checkpoint.status === 'saving'
              ? 'Saving recovery…'
              : checkpoint.message || 'Automatic recovery is ready. Saved recovery expires after 7 days.'}
        </span>
        {['local', 'conflict'].includes(checkpoint.status) && (
          <PressButton className="btn btn--ghost btn--sm" onClick={() => checkpoint.retry()}>
            Retry sync
          </PressButton>
        )}
        {checkpoint.status === 'conflict' && (
          <>
            <PressButton
              className="btn btn--ghost btn--sm"
              onClick={async () => {
                if (
                  await confirmDialog(
                    'Replace account recovery with the copy currently open in this tab? The other tab may have newer edits.'
                  )
                )
                  checkpoint.retry({ replace: true })
              }}
            >
              Keep this tab’s copy
            </PressButton>
            <PressButton
              className="btn btn--ghost btn--sm"
              onClick={async () => {
                if (
                  await confirmDialog(
                    'Replace the editor with account recovery? Copy or download any local wording you want to keep first.'
                  )
                )
                  checkpoint.loadRemote()
              }}
            >
              Load account copy
            </PressButton>
          </>
        )}
      </div>
    </div>
  )
}
