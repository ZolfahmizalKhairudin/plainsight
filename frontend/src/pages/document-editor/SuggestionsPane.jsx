import PressButton from '../../components/PressButton'

/** "Suggestions" tab: run a review, then find or apply each suggested change. */
export default function SuggestionsPane({
  prefix,
  visible,
  review,
  stale,
  busy,
  canReview,
  onReview,
  onLocate,
  onApply,
}) {
  return (
    <section
      role="tabpanel"
      className="card document-editor-pane document-editor-review"
      id={`${prefix}-review-panel`}
      aria-labelledby={`${prefix}-review-tab`}
      data-active={visible}
    >
      <h2>Suggested improvements</h2>
      <p>Suggestions are optional. Review changes to rights, obligations and commercial terms before using them.</p>
      <PressButton className="btn btn--primary" disabled={!!busy || !canReview} onClick={onReview}>
        {review ? 'Review current text again' : 'Get suggestions'}
      </PressButton>
      {review && (
        <>
          <span className="ai-badge" data-method={review.method === 'ai' ? 'ai' : 'rules'}>
            {review.method === 'ai' ? '✦ AI suggestions' : 'Built-in checks'}
          </span>
          <p className="form-hint">{review.message}</p>
          {stale && (
            <p className="alert document-editor-stale" role="status">
              The text changed after this review. Review it again before applying more suggestions.
            </p>
          )}
          {!review.suggestions.length && (
            <p className="document-editor-empty">
              No confirmed suggestions from this review. This does not mean the agreement is complete or legally
              approved.
            </p>
          )}
          <ol className="document-editor-suggestions">
            {review.suggestions.map((item, index) => (
              <li key={index}>
                <h3>{item.title}</h3>
                <p>{item.reason}</p>
                <details open>
                  <summary>Current wording</summary>
                  <blockquote>{item.original}</blockquote>
                </details>
                {item.replacement && (
                  <>
                    <strong className="label">Suggested wording</strong>
                    <blockquote className="document-editor-proposal">{item.replacement}</blockquote>
                    {item.changes_terms && (
                      <p className="document-editor-term-note">
                        This may change agreed terms or introduce a detail that needs confirmation.
                      </p>
                    )}
                  </>
                )}
                <div className="document-editor-suggestion-actions">
                  <PressButton
                    className="btn btn--ghost btn--sm"
                    disabled={!!busy || stale}
                    onClick={() => onLocate(item)}
                  >
                    Find passage
                  </PressButton>
                  {item.replacement && (
                    <PressButton
                      className="btn btn--primary btn--sm"
                      disabled={!!busy || stale}
                      onClick={() => onApply(item)}
                    >
                      Apply suggestion
                    </PressButton>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}
