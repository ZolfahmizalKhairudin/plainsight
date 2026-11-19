import RollingNumber from '../../components/RollingNumber'
import { riskColors } from '../../services/riskPresentation'
import ScoreExplanation from './ScoreExplanation'

const catLabel = cat => (cat === 'ip' ? 'Intellectual Property' : cat.charAt(0).toUpperCase() + cat.slice(1))
const barColor = score => riskColors(score >= 60 ? 'high' : score >= 35 ? 'medium' : score >= 10 ? 'ok' : 'low').text

/** Overall risk score and the per-category bars. */
export default function RiskIndicators({ analysis }) {
  const scoreColors = riskColors(analysis.risk_level, analysis.risk_label)
  const scoreLabel = analysis.risk_level === 'ok' ? 'No scored issues' : analysis.risk_label
  return (
    <section className="results-risk" aria-label="Risk indicators">
      <div
        className="results-risk__overall"
        style={{
          '--score-ink': scoreColors.text,
          '--score-soft': scoreColors.bg,
          '--score-edge': scoreColors.border,
        }}
      >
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
        <ScoreExplanation analysis={analysis} />
      </div>
      <h3 className="results-risk__heading">Category indicators</h3>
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
