import PressButton, { PressLink } from '../../components/PressButton'
import RiskBadge from '../../components/RiskBadge'
import { riskColors } from '../../services/riskPresentation'
import Icon from '../../components/Icon'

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
          <Icon name="file" size={17} />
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
