import PressButton, { PressLink } from '../../components/PressButton'
import RiskBadge from '../../components/RiskBadge'

const dateLabel = date =>
  date
    ? new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Date unavailable'

/** One saved analysis or agreement draft in History: its name opens it, one mark says what it needs. */
export default function HistoryRow({ item, deleting, loading, onDelete }) {
  const href = item.kind === 'draft' ? `/agreements?draft=${item.id}&view=preview&from=history` : `/results/${item.id}`
  return (
    <div className="analysis-row history-row">
      <div className="analysis-row__info">
        <PressLink to={href} className="analysis-row__file">
          {item.title || 'Untitled document'}
        </PressLink>
        <p className="analysis-row__meta">
          {item.kind === 'draft' ? 'Agreement draft · updated ' : 'Analysis · '}
          {dateLabel(item.date)}
        </p>
      </div>
      {item.kind === 'analysis' && <RiskBadge level={item.risk_level} label={item.risk_label} />}
      <PressButton
        type="button"
        className="btn btn--danger-ghost btn--sm history-row__delete"
        disabled={!!deleting || loading}
        onClick={() => onDelete(item)}
        aria-label={`Delete ${item.title || 'document'}`}
      >
        {deleting === item.key ? 'Deleting…' : 'Delete'}
      </PressButton>
    </div>
  )
}
