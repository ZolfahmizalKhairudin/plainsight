import PressButton from '../../components/PressButton'
import Icon from '../../components/Icon'

/** One-line summary of the brief above a generated draft, with a button to reopen the form. */
export default function BriefSummary({ brief, open, busy, onToggle }) {
  return (
    <div className="agreement-brief-summary">
      <div>
        <span className="agreement-eyebrow">YOUR BRIEF</span>
        <strong>
          {brief.agreement_type === 'Other' ? brief.custom_type || 'Other' : brief.agreement_type}{' '}
          <span>· {brief.language}</span>
        </strong>
        <p>{brief.purpose || 'Your saved agreement details'}</p>
      </div>
      <PressButton
        type="button"
        className="btn btn--ghost btn--sm"
        aria-label={open ? 'Close brief' : 'Edit brief'}
        aria-expanded={open}
        aria-controls={open ? 'agreement-brief-form' : undefined}
        disabled={!!busy}
        onClick={onToggle}
      >
        {open ? (
          <Icon name="x" size={20} />
        ) : (
          'Edit brief'
        )}
      </PressButton>
    </div>
  )
}
