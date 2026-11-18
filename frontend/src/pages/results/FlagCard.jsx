import PressButton from '../../components/PressButton'
import RiskBadge from '../../components/RiskBadge'
import { riskColors } from '../../services/riskPresentation'

/** One flagged clause: title, risk, quoted wording, explanation, context check and suggestion. */
export default function FlagCard({ flag, onOpenSource }) {
  const fc = riskColors(flag.risk)
  return (
    <div
      key={flag.id}
      className="flag-card"
      data-risk={flag.risk}
      style={{ '--flag-left': fc.left, '--flag-edge': fc.border, '--flag-tint': fc.bg }}
    >
      <div className="flag-card__header">
        <h3 className="flag-card__title">{flag.title}</h3>
        <RiskBadge level={flag.risk} />
      </div>
      {flag.source && (
        <p
          style={{
            fontSize: 'calc(11px * var(--app-text-scale, 1))',
            color: 'var(--ink-3)',
            margin: '4px 0 10px',
          }}
        >
          {flag.source}
        </p>
      )}
      {flag.text && <blockquote className="flag-card__excerpt">"{flag.text}"</blockquote>}
      <PressButton className="btn btn--ghost btn--sm source-link" type="button" onClick={() => onOpenSource(flag)}>
        Show original clause →
      </PressButton>
      {flag.also_identified?.length > 0 && (
        <p className="form-hint">
          Also identified here: {flag.also_identified.join('; ')}. This passage is counted once in this category.
        </p>
      )}
      <p className="flag-card__explanation">{flag.explanation}</p>
      {flag.verification && (
        <details className="finding-verification">
          <summary>Context check</summary>
          <p>{flag.verification}</p>
          {flag.context_quotes?.map((quote, i) => (
            <PressButton
              className="context-quote"
              key={i}
              onClick={() => onOpenSource({ ...quote, title: 'Related context' })}
            >
              {quote.text} <span>Show in document →</span>
            </PressButton>
          ))}
        </details>
      )}
      {flag.suggestion && (
        <div className="flag-card__suggestion">
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <strong>Suggestion:</strong> {flag.suggestion}
        </div>
      )}
    </div>
  )
}
