import { useId, useState } from 'react'
import { MEANING } from '../../services/riskExplanation'
import { summarizeRisk } from '../../services/riskSummary'
import Icon from '../../components/Icon'

const RISK_WORD = { high: 'High', medium: 'Medium', low: 'Low' }

// The first sentence of the AI's reason, so each item stays short.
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

/** "Why <level> risk?": the findings that set the level, and what each level means. */
export default function ScoreExplanation({ analysis, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const panelId = useId()
  const summary = summarizeRisk(analysis)
  const word = RISK_WORD[summary.level]
  const title = word ? `${word} risk` : 'no scored issues'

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
        Why {title}?
        <Icon name="chevron-down" size={16} className="score-why__chevron" />
      </button>

      <div id={panelId} className="score-why__panel" hidden={!open}>
        {summary.total === 0 ? (
          <p className="score-why__text">
            No finding was supported by the agreement's wording. The review can still miss terms, so read the
            agreement yourself.
          </p>
        ) : (
          <>
            <p className="score-why__lead">
              The overall level follows the most serious finding.{' '}
              {summary.top.length === 1
                ? `One finding is rated ${word.toLowerCase()}:`
                : `${summary.top.length} findings are rated ${word.toLowerCase()}:`}
            </p>
            <ol className="score-why__parts">
              {summary.top.map(flag => (
                <li key={flag.id} data-risk={flag.risk}>
                  <button type="button" className="score-why__finding" onClick={() => goToFinding(flag)}>
                    <span className="score-why__title">{flag.title}</span>
                    {(flag.verification || flag.explanation) && (
                      <span className="score-why__meta">{firstSentence(flag.verification || flag.explanation)}</span>
                    )}
                  </button>
                </li>
              ))}
            </ol>
            <dl className="score-why__meanings">
              {['high', 'medium', 'low'].map(risk => (
                <div key={risk} data-risk={risk}>
                  <dt>{RISK_WORD[risk]}</dt>
                  <dd>{MEANING[risk]}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <p className="score-why__note">
          Select a finding to jump to its clause. The level is a review indicator, not a legal judgement.
        </p>
      </div>
    </div>
  )
}
