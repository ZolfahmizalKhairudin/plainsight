import PressButton from '../../components/PressButton'
import { DETAIL_FIELDS, HINTS, TYPES } from './briefOptions'

const MIN_PURPOSE = 20
const MORE_FIELDS = ['jurisdiction', 'payment', 'start_date', 'duration', 'special_terms']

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

/** A numbered part of the brief with a tag saying how much it matters. */
function Step({ number, title, tag, note, children }) {
  const id = `agreement-step-${number}`
  return (
    <section className="brief-step" data-tag={tag.toLowerCase()} aria-labelledby={id}>
      <header className="brief-step__head">
        <span className="brief-step__number" aria-hidden="true">
          {number}
        </span>
        <h3 id={id}>{title}</h3>
        <span className="brief-tag">{tag}</span>
      </header>
      {note && <p className="brief-step__note">{note}</p>}
      {children}
    </section>
  )
}

const filled = values => values.filter(value => String(value || '').trim()).length
const addedLabel = count => (count ? `${count} added` : null)

/** The brief: what is required, what is recommended and what is optional. */
export default function BriefForm({ brief, hasDraft, busy, locked, onChange, onSubmit }) {
  const field = (label, name, maxLength, placeholder, type) => (
    <BriefField {...{ label, name, maxLength, placeholder, type, brief, onChange }} />
  )
  const purposeLength = brief.purpose.trim().length
  const enough = purposeLength >= MIN_PURPOSE
  const detailFields = DETAIL_FIELDS[brief.agreement_type] || []
  const detailCount = filled(detailFields.map(([key]) => brief.details?.[key]))
  const detailSummary = detailFields
    .slice(0, 3)
    .map(([, label]) => label.toLowerCase())
    .join(', ')
  const moreCount = filled(MORE_FIELDS.map(key => brief[key]))

  return (
    <form id="agreement-brief-form" className="agreement-card agreement-brief" onSubmit={onSubmit}>
      <div className="agreement-brief-heading">
        <h2>{hasDraft ? 'Edit your brief' : 'Tell us what you need'}</h2>
        <p>
          Only step 1 is needed for a draft. The rest makes it more specific and leaves fewer [PLACEHOLDERS] for you to
          fill in later.
        </p>
      </div>
      <fieldset disabled={!!busy || locked}>
        <Step number={1} title="The essentials" tag="Required">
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
          <div className="form-group brief-purpose">
            <label className="label" htmlFor="agreement-purpose">
              What should this agreement cover?
            </label>
            <textarea
              className="input"
              id="agreement-purpose"
              aria-describedby="agreement-purpose-hint agreement-purpose-count"
              required
              minLength={MIN_PURPOSE}
              maxLength={4000}
              rows={4}
              value={brief.purpose}
              onChange={e => onChange('purpose', e.target.value)}
            />
            <div className="brief-purpose__foot">
              <p className="form-hint" id="agreement-purpose-hint">
                {HINTS[brief.agreement_type]}
              </p>
              <span className="brief-purpose__count" id="agreement-purpose-count" data-enough={enough || undefined}>
                {enough ? 'Enough to draft' : `${purposeLength} / ${MIN_PURPOSE} characters minimum`}
              </span>
            </div>
          </div>
        </Step>

        <Step
          number={2}
          title="Who is involved"
          tag="Recommended"
          note="Add each party's name and role. Names make the draft usable straight away; left empty, they become [PLACEHOLDERS]."
        >
          <div className="agreement-form-row">
            {field('First party', 'party_one', 300, 'e.g. Aina Rahman, seller')}
            {field('Second party', 'party_two', 300, 'e.g. Daniel Lee, buyer')}
          </div>
        </Step>

        <Step number={3} title="Make it specific" tag="Optional" note="Add what you already know. You can skip these.">
          {detailFields.length > 0 && (
            <details className="agreement-optional">
              <summary>
                Details for {brief.agreement_type.toLowerCase()}
                <span>{addedLabel(detailCount) || detailSummary}</span>
              </summary>
              <div>
                {detailFields.map(([key, label, hint]) => (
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
              Dates, payment and other terms
              <span>{addedLabel(moreCount) || 'Country, payment, start date, duration'}</span>
            </summary>
            <div>
              {field('Country / state', 'jurisdiction', 200, 'e.g. Malaysia, Selangor')}
              {field('Payment / financial terms', 'payment', 1500, 'Amount, currency, due date, deposit…')}
              <div className="agreement-form-row">
                {field('Start date', 'start_date', undefined, '', 'date')}
                {field('Duration', 'duration', 500, 'e.g. 12 months')}
              </div>
              <div className="form-group">
                <label className="label" htmlFor="agreement-special">
                  Other requirements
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
        </Step>

        <div className="brief-submit">
          <p className="form-hint">Review all generated wording before use.</p>
          <PressButton type="submit" className="btn btn--primary btn--full" disabled={!!busy}>
            {busy === 'generate'
              ? 'Creating your draft…'
              : hasDraft
                ? 'Regenerate draft'
                : 'Generate draft & suggestions'}
          </PressButton>
        </div>
      </fieldset>
    </form>
  )
}
