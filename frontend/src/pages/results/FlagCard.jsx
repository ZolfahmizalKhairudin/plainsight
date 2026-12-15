import PressButton from '../../components/PressButton'
import RiskBadge from '../../components/RiskBadge'
import { riskColors } from '../../services/riskPresentation'
import Icon from '../../components/Icon'
import { MEANING } from '../../services/riskExplanation'

const RISK_WORD = { high: 'High', medium: 'Medium', low: 'Low' }

const plain = text => (text || '').replace(/\s+/g, ' ').trim().toLowerCase()
// Context quotes that only repeat the flagged clause add nothing, so they are left out.
const extraQuotes = flag =>
  (flag.context_quotes || []).filter(quote => {
    const text = plain(quote.text)
    const clause = plain(flag.text)
    return text && !clause.includes(text) && !text.includes(clause)
  })

/** One flagged clause: title, risk, quoted wording, explanation, context and source, and suggestion. */
export default function FlagCard({ flag, onOpenSource }) {
  const fc = riskColors(flag.risk)
  const quotes = extraQuotes(flag)
  const showInDocument = (
    <PressButton className="btn btn--ghost btn--sm source-link" type="button" onClick={() => onOpenSource(flag)}>
      Show in document ›
    </PressButton>
  )
  return (
    <div
      key={flag.id}
      id={`flag-${flag.id}`}
      tabIndex={-1}
      className="flag-card"
      data-risk={flag.risk}
      style={{ '--flag-left': fc.left, '--flag-edge': fc.border, '--flag-tint': fc.bg }}
    >
      <div className="flag-card__header">
        <h3 className="flag-card__title">{flag.title}</h3>
        <RiskBadge level={flag.risk} />
      </div>
      {flag.source && <p className="flag-card__source">{flag.source}</p>}
      {flag.text && <blockquote className="flag-card__excerpt">"{flag.text}"</blockquote>}
      {flag.also_identified?.length > 0 && (
        <p className="form-hint">
          Also identified here: {flag.also_identified.join('; ')}. This passage is counted once in this category.
        </p>
      )}
      <p className="flag-card__explanation">{flag.explanation}</p>
      {RISK_WORD[flag.risk] && (
        <p className="flag-card__why" data-risk={flag.risk}>
          {flag.risk_reason ? (
            <>
              <strong>Why {RISK_WORD[flag.risk]} risk:</strong> {flag.risk_reason}
            </>
          ) : (
            <>
              <strong>What {RISK_WORD[flag.risk]} risk means:</strong> {MEANING[flag.risk]}
            </>
          )}
        </p>
      )}
      {flag.verification || quotes.length ? (
        <details className="finding-verification">
          <summary>Context &amp; source</summary>
          {flag.verification && <p>{flag.verification}</p>}
          {quotes.length > 0 && <p className="finding-verification__label">Related wording elsewhere</p>}
          {quotes.map((quote, i) => (
            <PressButton
              className="context-quote"
              key={i}
              onClick={() => onOpenSource({ ...quote, title: 'Related context' })}
            >
              {quote.text} <span>Show in document ›</span>
            </PressButton>
          ))}
          {showInDocument}
        </details>
      ) : (
        showInDocument
      )}
      {flag.suggestion && (
        <div className="flag-card__suggestion">
          <Icon name="lightbulb" size={14} />
          <strong>Suggestion:</strong> {flag.suggestion}
        </div>
      )}
    </div>
  )
}
