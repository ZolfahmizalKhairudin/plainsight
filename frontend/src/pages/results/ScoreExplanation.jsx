import { useId, useState } from 'react'
import { BANDS, LEGACY, MEANING, STRENGTH, bandFor, explainScore } from '../../services/riskExplanation'
import Icon from '../../components/Icon'

const RISK_WORD = { high: 'High', medium: 'Medium', low: 'Low' }
const percent = share => `${Math.round(share * 100)}%`
const round = value => Math.round(value)

// The first sentence of the AI's reason, so each step stays short.
function firstSentence(text = '') {
  const match = String(text).match(/^[\s\S]*?[.!?](\s|$)/)
  const sentence = (match ? match[0] : String(text)).trim()
  return sentence.length > 220 ? `${sentence.slice(0, 217).trimEnd()}…` : sentence
}

function goToFinding(flag) {
  const card = document.getElementById(`flag-${flag.id}`)
  if (!card) return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  card.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
  card.focus({ preventScroll: true })
  card.setAttribute('data-highlight', '')
  window.setTimeout(() => card.removeAttribute('data-highlight'), 1800)
}

/** One sentence on why the report sits in its band. */
function verdict(why) {
  const strongest = why.strongest
  if (!strongest) return null
  if (why.ceiling)
    return (
      <>
        None of the {why.parts.length} findings is more serious than <strong>{RISK_WORD[strongest.risk]}</strong>, so the
        overall level stays at {RISK_WORD[strongest.risk].toLowerCase()} risk, however many there are.
      </>
    )
  const own = bandFor(round(100 * STRENGTH[strongest.risk]))
  if (own.level === why.band.level)
    return (
      <>
        Your strongest finding, <strong>{strongest.title}</strong>, is rated <strong>{RISK_WORD[strongest.risk]}</strong>. One{' '}
        {RISK_WORD[strongest.risk].toLowerCase()} finding on its own is enough for {why.band.label.toLowerCase()} risk.
      </>
    )
  return (
    <>
      No single finding is {why.band.label.toLowerCase()} on its own. The strongest, <strong>{strongest.title}</strong>, is{' '}
      {RISK_WORD[strongest.risk].toLowerCase()}, but {why.parts.length} findings together raise the score into{' '}
      {why.band.label.toLowerCase()} risk.
    </>
  )
}

function FindingButton({ flag, children }) {
  return (
    <button type="button" className="score-why__finding" onClick={() => goToFinding(flag)}>
      <span className="score-why__title">{flag.title}</span>
      {children}
    </button>
  )
}

/** "Why this risk?": the reason for the band, then each finding's step in the score. */
export default function ScoreExplanation({ analysis, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  const why = explainScore(analysis)
  const level = why.band.level === 'ok' ? 'no scored issues' : `${why.band.label} risk`
  const lower = why.parts.length ? bandFor(why.withoutStrongest) : null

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
        <Icon name="chevron-down" size={16} className="score-why__chevron" />
      </button>

      <div id={panelId} className="score-why__panel" hidden={!open}>
        <p className="score-why__lead">
          The score is <strong>{why.score}</strong> out of 100.{' '}
          {why.band.level === 'ok'
            ? `Scores from ${why.band.from} to ${why.band.to} mean no issue was scored.`
            : `${why.band.label} risk covers ${why.band.from} to ${why.band.to}.`}
        </p>
        {(why.method === 'v5' || why.method === 'v4') && why.parts.length > 0 && <p className="score-why__verdict">{verdict(why)}</p>}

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
        ) : (why.method === 'v5' || why.method === 'v4') && why.matches ? (
          <>
            <h4 className="score-why__heading">How each finding adds to the score</h4>
            <ol className="score-why__steps">
              {why.parts.map(part => (
                <li key={part.flag.id} data-risk={part.flag.risk}>
                  <div className="score-why__step-head">
                    <FindingButton flag={part.flag}>
                      <span className="score-why__meta">
                        <span className="score-why__chip">{RISK_WORD[part.flag.risk]}</span> {MEANING[part.flag.risk]}
                      </span>
                    </FindingButton>
                    <span className="score-why__delta">
                      <strong>+{round(part.points)}</strong>
                      <small>
                        {round(part.before)} → {round(part.after)}
                      </small>
                    </span>
                  </div>
                  {(part.flag.verification || part.flag.explanation) && (
                    <p className="score-why__reason">
                      <span>Why it was flagged:</span> {firstSentence(part.flag.verification || part.flag.explanation)}
                    </p>
                  )}
                  <span
                    className="score-why__bar"
                    aria-hidden="true"
                    style={{ '--before': `${part.before}%`, '--added': `${part.points}%` }}
                  />
                </li>
              ))}
            </ol>
            <p className="score-why__total">
              <span>Overall score (rounded, at most 99)</span>
              <strong>{why.score}</strong>
            </p>
            {why.ceiling && (
              <p className="score-why__lever">
                These findings add up to {why.ceiling.uncapped}, but the overall level can’t be higher than your most
                serious finding ({RISK_WORD[why.strongest.risk]}), so the score stops at <strong>{why.ceiling.limit}</strong>.
              </p>
            )}
            {lower && (
              <p className="score-why__lever">
                Most of the score comes from <strong>{why.parts[0].flag.title}</strong>. If that term were changed or
                removed, the score would be <strong>{why.withoutStrongest}</strong>
                {lower.level === 'ok' ? ' (no scored issues)' : ` (${lower.label.toLowerCase()} risk)`}.
              </p>
            )}
            <details className="score-why__how">
              <summary>How the score works</summary>
              <p>
                Findings are taken strongest first. Each one takes a share of the room still left below 100: high{' '}
                {percent(STRENGTH.high)}, medium {percent(STRENGTH.medium)}, low {percent(STRENGTH.low)}. So one finding
                lands exactly on its own level (high 60, medium 35, low 15), and every extra finding raises the score by
                less than the one before.{' '}
                {why.method === 'v5'
                  ? 'The overall level is never higher than the most serious finding: low findings alone stop at 34, medium ones at 59.'
                  : 'This report was scored before the limit that keeps the overall level at or below the most serious finding.'}{' '}
                Only findings checked against the full agreement count; questions do not.
              </p>
            </details>
          </>
        ) : why.method === 'v3' && why.matches ? (
          <>
            <p className="score-why__text">
              This report was scored with the earlier method: the strongest finding counts in full and the next three
              add 20%, 10% and 5% of their weight (high {LEGACY.weights.high}, medium {LEGACY.weights.medium}, low{' '}
              {LEGACY.weights.low}). New reports use the current method.
            </p>
            <ol className="score-why__parts">
              {why.parts.map(part => (
                <li key={part.flag.id} data-risk={part.flag.risk} data-zero={part.points === 0 || undefined}>
                  <FindingButton flag={part.flag}>
                    <span className="score-why__meta">{RISK_WORD[part.flag.risk]} risk</span>
                  </FindingButton>
                  <strong className="score-why__points">+{Number.isInteger(part.points) ? part.points : part.points.toFixed(1)}</strong>
                </li>
              ))}
            </ol>
            <p className="score-why__total">
              <span>Overall score (rounded)</span>
              <strong>{why.score}</strong>
            </p>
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
                  <FindingButton flag={part.flag}>
                    <span className="score-why__meta">{RISK_WORD[part.flag.risk]} risk</span>
                  </FindingButton>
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
