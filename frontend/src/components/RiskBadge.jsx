import { riskLevel } from '../services/riskPresentation'
const LABELS = {
  high: 'HIGH RISK',
  medium: 'MEDIUM RISK',
  low: 'LOW RISK',
  ok: 'NO SCORED ISSUES',
  unknown: 'NOT SCORED',
}
export default function RiskBadge({ level, label }) {
  const risk = riskLevel(level, label)
  return (
    <span className="risk-badge" data-risk={risk}>
      <svg
        aria-hidden="true"
        width="14"
        height="14"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {risk === 'high' ? (
          <>
            <path d="m10 2 8 15H2Z" />
            <path d="M10 7v4m0 3h.01" />
          </>
        ) : risk === 'medium' ? (
          <>
            <path d="m10 2 8 8-8 8-8-8Z" />
            <path d="M10 6v5m0 3h.01" />
          </>
        ) : risk === 'low' || risk === 'ok' ? (
          <>
            <circle cx="10" cy="10" r="8" />
            <path d="m6 10 3 3 5-6" />
          </>
        ) : (
          <>
            <circle cx="10" cy="10" r="8" />
            <path d="M10 6v5m0 3h.01" />
          </>
        )}
      </svg>
      <span>{label || LABELS[risk]}</span>
    </span>
  )
}
