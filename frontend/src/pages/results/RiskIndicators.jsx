import RiskBadge from '../../components/RiskBadge'
import { riskColors } from '../../services/riskPresentation'
import { summarizeRisk } from '../../services/riskSummary'
import ScoreExplanation from './ScoreExplanation'

const catLabel = cat => (cat === 'ip' ? 'Intellectual Property' : cat.charAt(0).toUpperCase() + cat.slice(1))
const LEVEL_WORD = { high: 'High', medium: 'Medium', low: 'Low', ok: 'No scored issues' }
const findings = n => `${n} finding${n === 1 ? '' : 's'}`

/**
 * Risk section: the overall level with how many findings sit at each level, and each
 * category's own level. No 0-100 number: a level and counts say what the review found
 * without suggesting more precision than it has.
 */
export default function RiskOverview({ analysis }) {
  const summary = summarizeRisk(analysis)
  const colors = riskColors(summary.level)
  const breakdown = ['high', 'medium', 'low'].filter(risk => summary.counts[risk]).map(risk => `${summary.counts[risk]} ${risk}`)
  return (
    <section
      className="card results-risk risk-section animate-fade-in"
      aria-labelledby="risk-section-title"
      style={{ '--score-ink': colors.text, '--score-soft': colors.bg, '--score-edge': colors.border }}
    >
      <h2 id="risk-section-title" className="risk-section__title">
        Risk level
      </h2>
      <div className="risk-section__grid">
        <div className="results-risk__overall">
          <h3>Overall</h3>
          <p className="results-risk__value results-risk__level">
            <strong>{LEVEL_WORD[summary.level]}</strong>
          </p>
          <p className="results-risk__counts">
            {summary.total ? `${findings(summary.total)}: ${breakdown.join(' · ')}` : 'No supported findings'}
          </p>
        </div>

        <div className="risk-section__categories">
          <h3>By category</h3>
          <ul className="results-risk__categories">
            {summary.categories.map(({ category, level, count }) => (
              <li className="results-risk__category results-risk__category--level" key={category}>
                <span>{catLabel(category)}</span>
                <span className="results-risk__category-level">
                  {count > 0 && <small>{findings(count)}</small>}
                  {level === 'ok' ? <span className="results-risk__none">None</span> : <RiskBadge level={level} />}
                </span>
              </li>
            ))}
          </ul>
          <p className="results-risk__note">
            Each level follows the most serious supported finding. Review the agreement for terms the analysis may
            have missed.
          </p>
        </div>
      </div>
      <ScoreExplanation analysis={analysis} />
    </section>
  )
}
