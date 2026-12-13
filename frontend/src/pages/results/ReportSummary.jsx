import PressButton, { PressLink } from '../../components/PressButton'
import Icon from '../../components/Icon'
import EmailButton from '../../components/EmailButton'

const count = (flags, risk) => flags.filter(flag => flag.risk === risk).length

/** The top of a report: the file, one line on what needs attention, and the actions. */
export default function ReportSummary({ analysis, id, admin, flags, onDelete }) {
  const ask = count(flags, 'high')
  const look = count(flags, 'medium')
  const minor = count(flags, 'low')
  const fine = Math.max(0, (analysis.clause_count || 0) - flags.length)
  const verdict = ask
    ? `${ask} ${ask === 1 ? 'clause' : 'clauses'} to ask about before you sign`
    : look
      ? `${look} ${look === 1 ? 'clause' : 'clauses'} worth a look before you sign`
      : flags.length
        ? 'Only minor points to read before you sign'
        : 'Nothing was flagged in this agreement'
  const tally = [ask && `${ask} ask first`, look && `${look} worth a look`, minor && `${minor} minor`, fine && `${fine} look fine`]
    .filter(Boolean)
    .join(' · ')
  return (
    <header className="report-head">
      <h1 className="report-head__title">{verdict}</h1>
      <p className="report-head__meta">
        {analysis.file_name} · Checked {new Date(analysis.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        {' · '}
        {analysis.ai_powered ? 'AI review' : 'Built-in rules'}
      </p>
      {tally && <p className="report-head__tally">{tally}</p>}
      {/* Main action first, everyday tools next, the destructive action set apart at the end. */}
      <div className="results-header__actions results-actions-grid">
        <PressLink
          className="btn btn--primary btn--sm results-action--main"
          to={admin ? `/admin/analyses/${id}/chat` : `/results/${id}/chat`}
        >
          Ask about this agreement
        </PressLink>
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
            <PressButton type="button" className="btn btn--danger-ghost btn--sm results-action--delete" onClick={onDelete}>
              Delete
            </PressButton>
          </div>
        </details>
      </div>
    </header>
  )
}
