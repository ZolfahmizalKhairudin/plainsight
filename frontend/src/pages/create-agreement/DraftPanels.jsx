// The read-only panels of the agreement workspace: the empty state, full preview,
// review checks, suggestions and the saved-versions list.
import PressButton, { PressLink } from '../../components/PressButton'
import { sectionTitle } from '../../services/agreementSections'

const HAS_PLACEHOLDER = /\[[^\]\n]+\]/

export function EmptyWorkspace() {
  return (
    <div className="agreement-card agreement-empty">
      <span className="agreement-empty__icon" aria-hidden="true">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
          <path d="M14 2v6h6M8 13h8M8 17h5" />
        </svg>
      </span>
      <h2>Your agreement starts here</h2>
      <p>
        You’ll get an editable draft, a checklist of details to complete and optional suggestions, all in one workspace.
      </p>
      <ol>
        <li>Describe the agreement</li>
        <li>Review one section at a time</li>
        <li>Save, download or send a copy</li>
      </ol>
    </div>
  )
}

export function DraftPreview({ draft }) {
  return (
    <article
      className="agreement-card agreement-preview workspace-pane"
      tabIndex={0}
      aria-label="Full agreement preview"
    >
      <span className="agreement-eyebrow">DRAFT · FOR REVIEW</span>
      <h2>{draft.title}</h2>
      {draft.sections.map((item, i) => (
        <section key={i}>
          <h3>
            {i + 1}. {sectionTitle(item.heading, i)}
          </h3>
          <p>{item.body}</p>
        </section>
      ))}
    </article>
  )
}

export function ReviewChecks({ draft, busy, missingCount, onCheck, onOpenSection }) {
  return (
    <section className="agreement-card workspace-pane" tabIndex={0} aria-label="Details to complete">
      <h2>Review checks and details to complete</h2>
      <div className="quality-actions">
        <PressButton className="btn btn--ghost btn--sm" disabled={!!busy} onClick={() => onCheck(false)}>
          Check current edits
        </PressButton>
        <PressButton className="btn btn--primary btn--sm" disabled={!!busy} onClick={() => onCheck(true)}>
          Full AI recheck
        </PressButton>
      </div>
      {draft.quality && (
        <>
          <p className="form-hint">
            {draft.quality.ai_review === 'completed'
              ? 'Includes an AI consistency review of this version. Review the checks below before use.'
              : draft.quality.ai_review === 'stale'
                ? 'The draft changed after its last review. Recheck the current wording.'
                : 'Local consistency checks completed. Use Full AI recheck for contextual review.'}
          </p>
          <ul className="quality-issues">
            {draft.quality.issues.map((issue, i) => (
              <li key={i} className={`quality-issue quality-issue--${issue.level}`}>
                <strong>
                  {issue.level === 'error'
                    ? 'Needs correction · '
                    : issue.level === 'info'
                      ? 'Confirm · '
                      : 'Review · '}
                  {issue.title}
                </strong>
                <p>{issue.detail}</p>
                {issue.quote && <blockquote>{issue.quote}</blockquote>}
                {issue.section != null && (
                  <PressButton className="workspace-text-link" onClick={() => onOpenSection(issue.section)}>
                    Open section {issue.section + 1} →
                  </PressButton>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="workspace-panel-intro">
        {missingCount
          ? 'Resolve these details and review any [PLACEHOLDERS] before using the agreement.'
          : 'No missing details were listed. Review the wording and confirm that all terms are complete.'}
      </p>
      {draft.missing_details.length > 0 && (
        <ul className="workspace-checklist">
          {draft.missing_details.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
      {draft.sections.map((item, i) =>
        HAS_PLACEHOLDER.test(item.body) ? (
          <PressButton key={i} type="button" className="workspace-detail-link" onClick={() => onOpenSection(i)}>
            Review section {i + 1}: {sectionTitle(item.heading, i) || 'Untitled section'} →
          </PressButton>
        ) : null
      )}
      <p className="form-hint">
        Missing-detail notes come from the last generation. Placeholder links reflect the current wording; recheck after
        editing.
      </p>
    </section>
  )
}

export function SuggestionsPanel({ draft, busy, onAdd }) {
  return (
    <section
      className="agreement-card agreement-suggestions workspace-pane"
      tabIndex={0}
      aria-label="Agreement suggestions"
    >
      <h2>Suggestions to consider</h2>
      <p className="workspace-panel-intro">Optional improvements. Review the wording before adding a clause.</p>
      {!draft.suggestions.length && (
        <p className="workspace-panel-intro">
          No suggestions are pending. You can add your own section from Edit draft.
        </p>
      )}
      {draft.suggestions.map((item, index) => (
        <div className="agreement-suggestion" key={index}>
          <h3>{item.title}</h3>
          <p>{item.reason}</p>
          {item.proposed_clause && (
            <>
              <blockquote>{item.proposed_clause}</blockquote>
              <PressButton
                className="btn btn--ghost btn--sm"
                disabled={!!busy || draft.sections.length >= 30}
                onClick={() => onAdd(index)}
              >
                Add clause to draft
              </PressButton>
            </>
          )}
        </div>
      ))}
    </section>
  )
}

export function DraftVersions({ draftId, versions }) {
  return (
    <details className="card draft-versions">
      <summary>
        {versions.length} saved version{versions.length === 1 ? '' : 's'}
      </summary>
      <p>Every saved change keeps a snapshot. Compare versions to inspect earlier wording.</p>
      <PressLink className="btn btn--ghost btn--sm" to={`/compare?draft=${draftId}`}>
        Compare saved versions
      </PressLink>
      <ol>
        {versions.map((version, i) => (
          <li key={version.id}>
            Version {versions.length - i} · {new Date(version.created_at).toLocaleString()}
          </li>
        ))}
      </ol>
    </details>
  )
}
