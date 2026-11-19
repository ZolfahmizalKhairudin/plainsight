import RollingNumber from '../../components/RollingNumber'
import { riskColors } from '../../services/riskPresentation'
import ScoreExplanation from './ScoreExplanation'

const catLabel = cat => (cat === 'ip' ? 'Intellectual Property' : cat.charAt(0).toUpperCase() + cat.slice(1))
const barColor = score => riskColors(score >= 60 ? 'high' : score >= 35 ? 'medium' : score >= 10 ? 'ok' : 'low').text

/** Overall risk: the score, its band and the explanation of how it was reached. */
export function OverallRisk({ analysis }) {
  const scoreColors = riskColors(analysis.risk_level, analysis.risk_label)
  const scoreLabel = analysis.risk_level === 'ok' ? 'No scored issues' : analysis.risk_label
  return (
    <section
      className="card results-risk risk-section risk-section--overall animate-fade-in"
      aria-labelledby="overall-risk-title"
      style={{
        '--score-ink': scoreColors.text,
        '--score-soft': scoreColors.bg,
        '--score-edge': scoreColors.border,
      }}
    >
      <h2 id="overall-risk-title" className="risk-section__title">
        Overall risk
      </h2>
      <div className="risk-section__body">
        <div className="results-risk__overall">
          <h3>Overall risk indicator</h3>
          <div className="results-risk__value" role="img" aria-label={`${analysis.risk_score} out of 100`}>
            <strong aria-hidden="true">
              <RollingNumber value={analysis.risk_score} decorative />
            </strong>
            <span aria-hidden="true">/ 100</span>
          </div>
          <div className="results-risk__track" aria-hidden="true">
            <div className="results-risk__fill" style={{ '--score-width': `${analysis.risk_score}%` }} />
          </div>
          <div className="results-risk__scale" aria-hidden="true">
            <span>0</span>
            <span>50</span>
            <span>100</span>
          </div>
          {scoreLabel && <p className="results-risk__status">{scoreLabel}</p>}
        </div>
        <ScoreExplanation analysis={analysis} defaultOpen />
      </div>
    </section>
  )
}

/** Category indicators: one bar per area of the agreement. */
export function CategoryRisk({ analysis }) {
  return (
    <section
      className="card results-risk risk-section risk-section--categories animate-fade-in"
      aria-labelledby="category-risk-title"
    >
      <h2 id="category-risk-title" className="risk-section__title">
        Category indicators
      </h2>
      <ul className="results-risk__categories">
        {Object.entries(analysis.categories || {}).map(([category, score]) => (
          <li className="results-risk__category" key={category} style={{ '--score-ink': barColor(score) }}>
            <div className="results-risk__category-label">
              <span>{catLabel(category)}</span>
              <strong>{score}</strong>
            </div>
            <div className="results-risk__track" aria-hidden="true">
              <div className="results-risk__fill" style={{ '--score-width': `${score}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="results-risk__note">
        Scores run from 0 to 100 and reflect supported findings. A zero means no issue was scored. Review the agreement
        for terms the analysis may have missed.
      </p>
    </section>
  )
}
