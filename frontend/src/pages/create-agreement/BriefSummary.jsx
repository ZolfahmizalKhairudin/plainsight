import PressButton from '../../components/PressButton'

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
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        ) : (
          'Edit brief'
        )}
      </PressButton>
    </div>
  )
}
