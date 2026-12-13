import { riskLevel } from '../services/riskPresentation'
import Icon from './Icon'
// Plain words for what the reader should do, in place of a risk grade.
export const LABELS = {
  high: 'Ask before signing',
  medium: 'Worth a look',
  low: 'Minor point',
  ok: 'Nothing flagged',
  unknown: 'Not scored',
}
const BADGE_ICON = { high: 'warning', medium: 'alert', low: 'circle-check', ok: 'circle-check' }

export default function RiskBadge({ level, label }) {
  const risk = riskLevel(level, label)
  return (
    <span className="risk-badge" data-risk={risk}>
      <Icon name={BADGE_ICON[risk] || 'info'} size={14} />
      <span>{risk === 'unknown' ? label || LABELS.unknown : LABELS[risk]}</span>
    </span>
  )
}
