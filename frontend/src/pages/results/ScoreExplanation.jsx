import { useId, useState } from 'react'
import { BANDS, WEIGHTS, explainScore } from '../../services/riskExplanation'

const RISK_WORD = { high: 'High', medium: 'Medium', low: 'Low' }
const points = value => (Number.isInteger(value) ? value : value.toFixed(1))
const shareText = share => (share === 1 ? 'counts in full' : share ? `${share * 100}% of its weight` : 'adds nothing more')

function goToFinding(flag) {
  const card = document.getElementById(`flag-${flag.id}`)
  if (!card) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  card.focus({ preventScroll: true })
  card.setAttribute('data-highlight', '')
  window.setTimeout(() => card.removeAttribute('data-highlight'), 1800)
}

/** "Why this risk?": the findings behind the overall score and what each one adds. */
export default function ScoreExplanation({ analysis, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  const why = explainScore(analysis)
  const level = why.band.level === 'ok' ? 'no scored issues' : `${why.band.label} risk`
  const lower = why.parts.length ? BANDS.find(band => band.from <= why.withoutStrongest && why.withoutStrongest <= band.to) : null

  return (
    <div className="score-why">
      <button
        type="button"
        className="score-why__toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(value => !value)}
      >
        <span className="score-why__icon" aria-hidden="true">
          ?
        </span>
        Why {level}?
        <svg className="score-why__chevron" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      <div id={panelId} className="score-why__panel" hidden={!open}>
        <p className="score-why__lead">
          The score is <strong>{why.score}</strong>.{' '}
          {why.band.level === 'ok'
            ? `Scores from ${why.band.from} to ${why.band.to} mean no issue was scored.`
            : `${why.band.label} covers ${why.band.from} to ${why.band.to}.`}
        </p>

        <ol className="score-why__bands" aria-label="Risk bands">
          {BANDS.map(band => (
            <li
              key={band.level}
              data-level={band.level}
              aria-current={band.level === why.band.level ? 'true' : undefined}
              style={{ '--band-size': band.to - band.from + 1 }}
            >
              <span>{band.level === 'ok' ? 'None' : band.label}</span>
              <small>
                {band.from}–{band.to}
              </small>
            </li>
          ))}
        </ol>

        {why.parts.length === 0 ? (
          <p className="score-why__text">
            No finding was scored, so nothing pushes the score up. The review can still miss terms, so read the
            agreement yourself.
          </p>
        ) : why.matches ? (
          <>
            <p className="score-why__text">
              The strongest finding sets the score. The next three add 20%, 10% and 5% of their weight (high{' '}
              {WEIGHTS.high}, medium {WEIGHTS.medium}, low {WEIGHTS.low}). More findings add nothing, so repeated issues
              cannot push the score to 100.
            </p>
            <ol className="score-why__parts">
              {why.parts.map(part => (
                <li key={part.flag.id} data-risk={part.flag.risk} data-zero={part.points === 0 || undefined}>
                  <button type="button" className="score-why__finding" onClick={() => goToFinding(part.flag)}>
                    <span className="score-why__title">{part.flag.title}</span>
                    <span className="score-why__meta">
                      {RISK_WORD[part.flag.risk]} · {part.weight} · {shareText(part.share)}
                    </span>
                  </button>
                  <strong className="score-why__points">+{points(part.points)}</strong>
                </li>
              ))}
            </ol>
            <p className="score-why__total">
              <span>Overall score (rounded)</span>
              <strong>{why.score}</strong>
            </p>
            {lower && (
              <p className="score-why__lever">
                Most of the score comes from <strong>{why.parts[0].flag.title}</strong>. If that term were changed or
                removed, the score would be <strong>{why.withoutStrongest}</strong>
                {lower.level === 'ok' ? ' (no scored issues)' : ` (${lower.label.toLowerCase()} risk)`}.
              </p>
            )}
          </>
        ) : (
          <>
            <p className="score-why__text">
              This report was scored with an earlier method, so the findings below may not add up to {why.score}. They
              are listed strongest first.
            </p>
            <ol className="score-why__parts">
              {why.parts.map(part => (
                <li key={part.flag.id} data-risk={part.flag.risk}>
                  <button type="button" className="score-why__finding" onClick={() => goToFinding(part.flag)}>
                    <span className="score-why__title">{part.flag.title}</span>
                    <span className="score-why__meta">{RISK_WORD[part.flag.risk]} risk</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
        <p className="score-why__note">
          Select a finding to jump to its clause. The score is a review indicator, not a legal judgement.
        </p>
      </div>
    </div>
  )
}
