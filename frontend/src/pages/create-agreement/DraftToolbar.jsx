import PressButton, { PressLink } from '../../components/PressButton'
import { GlassAction, GlassPanel } from '../../components/GlassControls'
import EmailButton from '../../components/EmailButton'
import { normalizeAgreement } from '../../services/agreementSections'

/** "Your draft" bar: save, download, print, e-mail, compare and delete. */
export default function DraftToolbar({ draft, draftId, busy, briefChanged, onSave, onDownload, onPrint, onDelete }) {
  return (
    <GlassPanel className="workspace-toolbar" style={{ padding: undefined }}>
      <div className="workspace-toolbar__meta">
        <h2>Your draft</h2>
        <span>{draft.sections.length} sections</span>
      </div>
      <div className="agreement-actions workspace-actions">
        <PressButton className="btn btn--primary btn--sm" disabled={!!busy || briefChanged} onClick={onSave}>
          {busy === 'save' ? 'Saving…' : 'Save draft'}
        </PressButton>
        <GlassAction className="btn btn--ghost btn--sm" size="sm" disabled={!!busy} onClick={onDownload}>
          {busy === 'download' ? 'Preparing…' : 'Download .docx'}
        </GlassAction>
        <GlassAction className="btn btn--ghost btn--sm" size="sm" disabled={!!busy} onClick={onPrint}>
          Print / PDF
        </GlassAction>
        <EmailButton
          small
          endpoint="/agreements/email"
          body={normalizeAgreement(draft)}
          description="the complete current draft, including all sections, edits, missing details and suggestions"
          disabled={!!busy}
        />
        {draftId && (
          <PressLink className="btn btn--ghost btn--sm" to={`/compare?draft=${draftId}`}>
            Compare saved versions
          </PressLink>
        )}
        {draftId && (
          <PressButton className="btn btn--danger-ghost btn--sm" disabled={!!busy} onClick={onDelete}>
            Delete draft
          </PressButton>
        )}
      </div>
    </GlassPanel>
  )
}
