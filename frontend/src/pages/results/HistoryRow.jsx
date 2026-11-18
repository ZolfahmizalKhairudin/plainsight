import PressButton, { PressLink } from '../../components/PressButton'
import RiskBadge from '../../components/RiskBadge'
import { riskColors } from '../../services/riskPresentation'

const dateLabel = date =>
  date
    ? new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Date unavailable'

/** One saved analysis or agreement draft in History. */
export default function HistoryRow({ item, deleting, loading, onDelete }) {
  return (
    <div className="analysis-row card history-row">
      <div className="analysis-row__info">
        <div className="analysis-row__file">
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <path d="M14 2v6h6M8 13h8M8 17h5" />
          </svg>
          <span>{item.title || 'Untitled document'}</span>
        </div>
        <div className="analysis-row__meta">
          <span className={`history-kind history-kind--${item.kind}`}>
            {item.kind === 'draft' ? 'Agreement draft' : 'Analysis'}
          </span>
          <span>
            {item.kind === 'draft' ? 'Updated ' : ''}
            {dateLabel(item.date)}
          </span>
          {item.kind === 'analysis' && (
            <span className="ai-badge" data-method={item.ai_powered ? 'ai' : 'rules'}>
              {item.ai_powered ? '✦ AI' : 'Built-in rules'}
            </span>
          )}
        </div>
      </div>
      {item.kind === 'analysis' && (
        <div className="analysis-row__score">
          <RiskBadge level={item.risk_level} label={item.risk_label} />
          <span className="score-num" style={{ color: riskColors(item.risk_level, item.risk_label).text }}>
            {item.risk_score}
          </span>
        </div>
      )}
      <div className="analysis-row__actions">
        <PressLink
          to={item.kind === 'draft' ? `/agreements?draft=${item.id}&view=preview&from=history` : `/results/${item.id}`}
          className="btn btn--ghost btn--sm"
          aria-label={`View ${item.title || 'document'}`}
        >
          View
        </PressLink>
        <PressButton
          type="button"
          className="btn btn--danger-ghost btn--sm"
          disabled={!!deleting || loading}
          onClick={() => onDelete(item)}
          aria-label={`Delete ${item.title || 'document'}`}
        >
          {deleting === item.key ? 'Deleting…' : 'Delete'}
        </PressButton>
      </div>
    </div>
  )
}
