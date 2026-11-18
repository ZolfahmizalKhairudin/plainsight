import PressButton from '../../components/PressButton'
import { DETAIL_FIELDS, HINTS, TYPES } from './briefOptions'

function BriefField({ label, name, maxLength, placeholder = '', type = 'text', brief, onChange }) {
  return (
    <div className="form-group">
      <label className="label" htmlFor={`agreement-${name}`}>
        {label}
      </label>
      <input
        className="input"
        id={`agreement-${name}`}
        type={type}
        value={brief[name]}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={e => onChange(name, e.target.value)}
      />
    </div>
  )
}

/** The brief: agreement type, what it should cover and optional details. */
export default function BriefForm({ brief, hasDraft, busy, locked, onChange, onSubmit }) {
  const field = (label, name, maxLength, placeholder, type) => (
    <BriefField {...{ label, name, maxLength, placeholder, type, brief, onChange }} />
  )
  return (
    <form id="agreement-brief-form" className="agreement-card agreement-brief" onSubmit={onSubmit}>
      <div className="agreement-brief-heading">
        <h2>{hasDraft ? 'Edit your brief' : 'Tell us what you need'}</h2>
        <p>Choose a type and describe the arrangement. Add extra details when you have them.</p>
      </div>
      <fieldset disabled={!!busy || locked}>
        <div className="agreement-form-row">
          <div className="form-group">
            <label className="label" htmlFor="agreement-type">
              Agreement type
            </label>
            <select
              className="input"
              id="agreement-type"
              value={brief.agreement_type}
              onChange={e => onChange('agreement_type', e.target.value)}
            >
              {TYPES.map(type => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="label" htmlFor="agreement-language">
              Language
            </label>
            <select
              className="input"
              id="agreement-language"
              value={brief.language}
              onChange={e => onChange('language', e.target.value)}
            >
              <option>English</option>
              <option>Bahasa Melayu</option>
            </select>
          </div>
        </div>
        {brief.agreement_type === 'Other' && (
          <div className="form-group">
            <label className="label" htmlFor="agreement-custom-type">
              Describe the type
            </label>
            <input
              className="input"
              id="agreement-custom-type"
              required
              maxLength={120}
              value={brief.custom_type}
              onChange={e => onChange('custom_type', e.target.value)}
            />
          </div>
        )}
        <div className="form-group">
          <label className="label" htmlFor="agreement-purpose">
            What should this agreement cover?
          </label>
          <p className="form-hint" id="agreement-purpose-hint">
            {HINTS[brief.agreement_type]}
          </p>
          <textarea
            className="input"
            id="agreement-purpose"
            aria-describedby="agreement-purpose-hint"
            required
            minLength={20}
            maxLength={4000}
            rows={4}
            value={brief.purpose}
            onChange={e => onChange('purpose', e.target.value)}
          />
        </div>
        {DETAIL_FIELDS[brief.agreement_type]?.length > 0 && (
          <details className="agreement-optional">
            <summary>
              Details for {brief.agreement_type.toLowerCase()} <span>Make the draft more specific</span>
            </summary>
            <div>
              {DETAIL_FIELDS[brief.agreement_type].map(([key, label, hint]) => (
                <div className="form-group" key={key}>
                  <label className="label" htmlFor={`agreement-detail-${key}`}>
                    {label}
                  </label>
                  <textarea
                    className="input"
                    id={`agreement-detail-${key}`}
                    rows={2}
                    maxLength={1500}
                    value={brief.details?.[key] || ''}
                    placeholder={hint}
                    onChange={e => onChange('details', { ...brief.details, [key]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </details>
        )}
        <details className="agreement-optional">
          <summary>
            More details <span>Parties, dates, payment and other terms</span>
          </summary>
          <div>
            {field('Country / state (optional)', 'jurisdiction', 200, 'e.g. Malaysia, Selangor')}
            <div className="agreement-form-row">
              {field('First party (optional)', 'party_one', 300, 'Name and role')}
              {field('Second party (optional)', 'party_two', 300, 'Name and role')}
            </div>
            {field('Payment / financial terms (optional)', 'payment', 1500, 'Amount, currency, due date, deposit…')}
            <div className="agreement-form-row">
              {field('Start date (optional)', 'start_date', undefined, '', 'date')}
              {field('Duration (optional)', 'duration', 500, 'e.g. 12 months')}
            </div>
            <div className="form-group">
              <label className="label" htmlFor="agreement-special">
                Other requirements (optional)
              </label>
              <textarea
                className="input"
                id="agreement-special"
                rows={3}
                maxLength={3000}
                value={brief.special_terms}
                onChange={e => onChange('special_terms', e.target.value)}
              />
            </div>
          </div>
        </details>
        <p className="form-hint">Unknown details appear as [PLACEHOLDERS]. Review all generated wording before use.</p>
        <PressButton type="submit" className="btn btn--primary btn--full" disabled={!!busy}>
          {busy === 'generate'
            ? 'Creating your draft…'
            : hasDraft
              ? 'Regenerate draft'
              : 'Generate draft & suggestions'}
        </PressButton>
      </fieldset>
    </form>
  )
}
