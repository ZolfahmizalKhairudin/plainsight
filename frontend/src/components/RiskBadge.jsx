import { riskLevel } from '../services/riskPresentation'
import Icon from './Icon'
const LABELS = {
  high: 'HIGH RISK',
  medium: 'MEDIUM RISK',
  low: 'LOW RISK',
  ok: 'NO SCORED ISSUES',
  unknown: 'NOT SCORED',
}
const BADGE_ICON = { high: 'warning', medium: 'alert', low: 'circle-check', ok: 'circle-check' }

export default function RiskBadge({ level, label }) {
  const risk = riskLevel(level, label)
  return (
    <span className="risk-badge" data-risk={risk}>
      <Icon name={BADGE_ICON[risk] || 'info'} size={14} />
      <span>{label || LABELS[risk]}</span>
    </span>
  )
}
