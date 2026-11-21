// The read-only panels of the agreement workspace: the empty state, full preview,
// review checks, suggestions and the saved-versions list.
import PressButton, { PressLink } from '../../components/PressButton'
import { sectionTitle } from '../../services/agreementSections'
import { reviewChecklist } from './reviewChecklist'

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

const GROUPS = [
  { level: 'error', title: 'Needs fixing', hint: 'The draft says something the brief did not, or contradicts itself.' },
  { level: 'review', title: 'Worth reviewing', hint: 'Decisions or wording to look at before you rely on the draft.' },
  { level: 'info', title: 'Quick confirmations', hint: 'Facts from your brief, listed so you can tick them off.' },
]

function IssueRow({ issue, onOpenSection }) {
  return (
    <li className="review-item" data-level={issue.level}>
      <div className="review-item__text">
        <strong>{issue.title}</strong>
        <p>{issue.detail}</p>
        {issue.quote && <blockquote>{issue.quote}</blockquote>}
      </div>
      {issue.section != null && (
        <PressButton className="btn btn--ghost btn--sm review-item__go" onClick={() => onOpenSection(issue.section)}>
          Section {issue.section + 1} →
        </PressButton>
      )}
    </li>
  )
}

export function ReviewChecks({ draft, busy, onCheck, onOpenSection }) {
  const list = reviewChecklist(draft)
  const counts = [
    ['error', list.groups.error.length, 'to fix'],
    ['blank', list.blanks.length + list.undecided.length, 'to fill in'],
    ['review', list.groups.review.length, 'to review'],
    ['info', list.groups.info.length, 'to confirm'],
  ].filter(([, n]) => n)
  const status = draft.quality?.ai_review

  const renderGroup = group => {
    const items = list.groups[group.level]
    if (!items.length) return null
    const body = (
      <>
        <p className="review-group__hint">{group.hint}</p>
        <ul className="review-items">
          {items.map((issue, i) => (
            <IssueRow key={`${issue.code}-${i}`} issue={issue} onOpenSection={onOpenSection} />
          ))}
        </ul>
      </>
    )
    return group.level === 'info' ? (
      <details key={group.level} className="review-group" data-level={group.level}>
        <summary>
          <h3>
            {group.title} <span>{items.length}</span>
          </h3>
        </summary>
        {body}
      </details>
    ) : (
      <section key={group.level} className="review-group" data-level={group.level} aria-label={group.title}>
        <h3>
          {group.title} <span>{items.length}</span>
        </h3>
        {body}
      </section>
    )
  }

  return (
    <section className="agreement-card workspace-pane review-checks" tabIndex={0} aria-label="Review checks">
      <header className="review-checks__head">
        <div>
          <h2>Review checks</h2>
          <p className="review-checks__status" data-stale={status === 'stale' || undefined}>
            {status === 'completed'
              ? 'AI consistency review done for this version.'
              : status === 'stale'
                ? 'The draft changed after its last review. Recheck the current wording.'
                : 'Local checks only. Run a full AI recheck for a contextual review.'}
          </p>
        </div>
        <div className="review-checks__actions">
          <PressButton className="btn btn--ghost btn--sm" disabled={!!busy} onClick={() => onCheck(false)}>
            Check current edits
          </PressButton>
          <PressButton className="btn btn--primary btn--sm" disabled={!!busy} onClick={() => onCheck(true)}>
            Full AI recheck
          </PressButton>
        </div>
      </header>

      <ul className="review-summary" aria-label="Summary">
        {counts.length ? (
          counts.map(([level, n, label]) => (
            <li key={level} data-level={level}>
              <strong>{n}</strong> {label}
            </li>
          ))
        ) : (
          <li data-level="clear">All clear: no open checks</li>
        )}
      </ul>

      {renderGroup(GROUPS[0])}
      {(list.blanks.length > 0 || list.undecided.length > 0) && (
        <section className="review-group" data-level="blank" aria-labelledby="review-blanks">
          <h3 id="review-blanks">
            Fill in the blanks <span>{list.blanks.length + list.undecided.length}</span>
          </h3>
          <p className="review-group__hint">Replace each placeholder with the real detail before anyone signs.</p>
          {list.blanks.length > 0 && (
            <ul className="review-blanks">
              {list.blanks.map(blank => (
                <li key={blank.label}>
                  <code>{blank.label}</code>
                  <span className="review-blanks__where">
                    {blank.sections.map(index => (
                      <PressButton
                        key={index}
                        className="review-blanks__section"
                        onClick={() => onOpenSection(index)}
                        aria-label={`Open section ${index + 1}, ${sectionTitle(draft.sections[index]?.heading, index)}`}
                      >
                        {sectionTitle(draft.sections[index]?.heading, index) || `Section ${index + 1}`} →
                      </PressButton>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {list.undecided.length > 0 && (
            <>
              <h4>Still to decide</h4>
              <ul className="review-undecided">
                {list.undecided.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {GROUPS.slice(1).map(renderGroup)}

      <p className="form-hint review-checks__foot">
        Blanks reflect the current wording. The other checks come from the last check; run one again after editing.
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
