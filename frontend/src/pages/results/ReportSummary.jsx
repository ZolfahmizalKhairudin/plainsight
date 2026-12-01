import PressButton, { PressLink } from '../../components/PressButton'
import Icon from '../../components/Icon'
import EmailButton from '../../components/EmailButton'

/** Top card of a report: file details, counts, summary and actions. The risk sections follow it. */
export default function ReportSummary({ analysis, id, admin, flagCount, onReadSource, onDelete }) {
  return (
    <div className="card results-header results-header--solo animate-fade-in">
      <div className="results-header__left">
        <div className="results-header__meta">
          <h2 className="results-header__filename">{analysis.file_name}</h2>
          <p className="results-header__date">
            Analysed {new Date(analysis.created_at).toLocaleDateString()}
            <>
              {' '}
              ·{' '}
              <span className="ai-badge" data-method={analysis.ai_powered ? 'ai' : 'rules'}>
                {analysis.ai_powered ? '✦ AI-powered' : 'Built-in rules'}
              </span>
            </>
          </p>
        </div>
        <div className="results-stats">
          <div className="stat">
            <span className="stat__value">{analysis.word_count?.toLocaleString()}</span>
            <span className="stat__label">Words</span>
          </div>
          <div className="stat">
            <span className="stat__value">{analysis.clause_count}</span>
            <span className="stat__label">Estimated clauses</span>
          </div>
          <div className="stat">
            <span className="stat__value">{flagCount}</span>
            <span className="stat__label">Flags</span>
          </div>
        </div>
        <p className="results-summary">{analysis.summary}</p>
        {/* Main action first, everyday tools next, the destructive action set apart at the end. */}
        <div className="results-header__actions results-actions-grid">
          <PressLink
            className="btn btn--primary btn--sm results-action--main"
            to={admin ? `/admin/analyses/${id}/chat` : `/results/${id}/chat`}
          >
            Ask Us
          </PressLink>
          <PressButton type="button" className="btn btn--ghost btn--sm" onClick={onReadSource}>
            Read source
          </PressButton>
          <details className="results-more">
            <summary className="btn btn--ghost btn--sm">
              More <Icon name="chevron-down" size={16} />
            </summary>
            <div className="results-more__items">
          {!admin && (
            <PressLink className="btn btn--ghost btn--sm" to={`/compare?analysis=${id}`}>
              Compare versions
            </PressLink>
          )}
          {!admin && (
            <PressLink className="btn btn--ghost btn--sm" to={`/editor?analysis=${id}`}>
              Improve document
            </PressLink>
          )}
          {!admin && <EmailButton small endpoint={`/analyses/${id}/email`} />}
          <PressButton type="button" className="btn btn--ghost btn--sm" onClick={() => window.print()}>
            Print report
          </PressButton>
          <PressButton
            type="button"
            className="btn btn--danger-ghost btn--sm results-action--delete"
            onClick={onDelete}
          >
            Delete
          </PressButton>
            </div>
          </details>
        </div>
      </div>
    </div>
  )
}
