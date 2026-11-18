// Illustrations for the three "how it works" chapters. Labelled examples, never live results.
import { GlassPanel } from '../../components/GlassControls'
import Icon from './Icon'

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
        <span className="ps-finding__symbol">
          <Icon name="flag" size={22} />
        </span>
        <div>
          <span className="ps-finding__level">High risk · Liability</span>
          <strong>Unlimited liability</strong>
          <p>No financial limit is specified. Consider requesting a cap.</p>
        </div>
      </div>
    </div>
  )
}

const EXAMPLE_CATEGORIES = [
  ['Liability', 80],
  ['Payment', 45],
  ['Intellectual property', 25],
  ['Confidentiality', 35],
  ['Termination', 60],
]

function ScoreVisual() {
  return (
    <div className="ps-score-art">
      <div className="ps-score-ring">
        <svg viewBox="0 0 160 160">
          <circle className="ps-score-ring__track" cx="80" cy="80" r="65" />
          <circle className="ps-score-ring__value" cx="80" cy="80" r="65" pathLength="100" strokeDasharray="62 100" />
        </svg>
        <div>
          <strong>
            62<span>/100</span>
          </strong>
          <span>Overall risk</span>
        </div>
      </div>
      <div className="ps-demo-categories">
        {EXAMPLE_CATEGORIES.map(([name, value]) => (
          <div className="ps-demo-category" key={name}>
            <div>
              <span>{name}</span>
              <strong>{value}</strong>
            </div>
            <div className="ps-demo-category__track">
              <i style={{ '--bar': `${value}%` }} />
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
