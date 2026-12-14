// Illustrations for the three "how it works" chapters. Labelled examples, never live results.
import { GlassPanel } from '../../components/GlassControls'
import Icon from './Icon'
import RiskMeter from './RiskMeter'

function UploadVisual() {
  return (
    <div className="ps-upload-art">
      <div className="ps-file-stack">
        <div className="ps-file-stack__back" />
        <div className="ps-file-stack__sheet">
          <Icon name="file" size={34} />
          <span>YOUR AGREEMENT</span>
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="ps-upload-well">
        <Icon name="upload" size={28} />
        <strong>A little less paperwork.</strong>
        <span>Upload a file or paste your text</span>
      </div>
      <div className="ps-formats">
        <span>PDF</span>
        <span>DOCX</span>
        <span>TXT</span>
      </div>
    </div>
  )
}

function FlagVisual() {
  return (
    <div className="ps-flag-art">
      <div className="ps-demo-document">
        <div className="ps-demo-document__heading">
          <Icon name="file" size={18} />
          <span>Service agreement</span>
        </div>
        <span className="ps-demo-kicker">08 / LIABILITY</span>
        <p>
          The client agrees to <mark>indemnify the provider against all claims, without limitation.</mark>
        </p>
        <div className="ps-paper-lines">
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="ps-finding">
        <div>
          <span className="ps-finding__level">
            <RiskMeter level={3} />
            High risk · Liability
          </span>
          <strong>Unlimited liability</strong>
          <p>No financial limit is specified. Consider requesting a cap.</p>
        </div>
      </div>
    </div>
  )
}

// Mirrors the real report: an overall level (the most serious finding), counts per level,
// and each category's own level. No 0-100 number.
const EXAMPLE_CATEGORIES = [
  ['Liability', 'high', 2],
  ['Payment', 'medium', 1],
  ['Intellectual property', 'low', 1],
  ['Confidentiality', 'low', 1],
  ['Termination', 'medium', 2],
]
// Share of the 7 findings per level, as ring segments on a 100-unit path with small gaps.
const EXAMPLE_SEGMENTS = [
  ['high', 24.6, 0],
  ['medium', 38.9, -28.6],
  ['low', 24.6, -71.4],
]

function ScoreVisual() {
  return (
    <div className="ps-score-art">
      <div className="ps-score-ring">
        <svg viewBox="0 0 160 160">
          <circle className="ps-score-ring__track" cx="80" cy="80" r="65" />
          {EXAMPLE_SEGMENTS.map(([risk, length, offset]) => (
            <circle
              key={risk}
              className="ps-score-ring__value"
              data-risk={risk}
              cx="80"
              cy="80"
              r="65"
              pathLength="100"
              strokeDasharray={`${length} 100`}
              strokeDashoffset={offset}
            />
          ))}
        </svg>
        <div>
          <strong data-risk="high">High</strong>
          <span>Overall risk</span>
        </div>
      </div>
      <p className="ps-score-counts">2 high · 3 medium · 2 low</p>
      <div className="ps-demo-categories">
        {EXAMPLE_CATEGORIES.map(([name, risk, count]) => (
          <div className="ps-demo-category" key={name}>
            <div>
              <span>{name}</span>
              <strong data-risk={risk}>
                {risk[0].toUpperCase() + risk.slice(1)} · {count}
              </strong>
            </div>
            <div className="ps-demo-category__track">
              <i data-risk={risk} style={{ '--bar': `${(count / 2) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function StoryVisual({ step }) {
  return (
    <GlassPanel className={`ps-product-stage ps-product-stage--${step}`} aria-hidden="true">
      <div className="ps-stage-label">
        <span className="ps-stage-label__dot" />
        Plainsight<span>Illustrative preview</span>
      </div>
      {step === 0 ? <UploadVisual /> : step === 1 ? <FlagVisual /> : <ScoreVisual />}
    </GlassPanel>
  )
}

/** One passive, frame-throttled listener. Native scrolling is never intercepted. */
