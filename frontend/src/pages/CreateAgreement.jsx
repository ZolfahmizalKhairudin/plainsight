import EmailButton from '../components/EmailButton'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../services/api'
import './CreateAgreement.css'

const TYPES = ['Tenancy', 'Freelance / services', 'Non-disclosure', 'Employment', 'Sale of goods', 'Partnership', 'Other']
const EMPTY = { agreement_type: 'Tenancy', custom_type: '', language: 'English', jurisdiction: '', party_one: '', party_two: '', start_date: '', purpose: '', payment: '', duration: '', special_terms: '' }
const HINTS = {
  Tenancy: 'Describe the property, permitted use, rent, deposit and responsibilities for maintenance.',
  'Freelance / services': 'Describe the work, deliverables, milestones, approval process and revision limits.',
  'Non-disclosure': 'Describe what is confidential, why it is shared, who receives it and permitted uses.',
  Employment: 'Describe the role, duties, work location, hours, compensation and proposed start date.',
  'Sale of goods': 'Describe the goods, quantity, quality, delivery, price and acceptance arrangements.',
  Partnership: 'Describe the venture, contributions, responsibilities, decision-making and profit sharing.',
  Other: 'Describe what each party will do and what you want this agreement to achieve.',
}
const textOf = doc => `${doc.title}\n\nDRAFT — FOR REVIEW\n\n${doc.sections.map((s,i) => `${i+1}. ${s.heading.replace(/^\s*\d+(?:\.\d+)*[.)]?\s+/, '')}\n${s.body}`).join('\n\n')}\n`

export default function CreateAgreement() {
  const [brief, setBrief] = useState({ ...EMPTY })
  const [draft, setDraft] = useState(null)
  const [draftId, setDraftId] = useState(null)
  const [saved, setSaved] = useState([])
  const [busy, setBusy] = useState('')
  const [dirty, setDirty] = useState(false)
  const [briefChanged, setBriefChanged] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState('edit')
  const [listError, setListError] = useState('')
  const request = useRef(null)
  const alive = useRef(true)
  const preview = useRef(null)

  async function refreshList() {
    try { const { data } = await api.get('/agreements'); if (alive.current) { setSaved(data); setListError('') } }
    catch (e) { if (alive.current) setListError(getErrorMessage(e, 'Could not load saved drafts.')) }
  }
  useEffect(() => {
    alive.current = true
    refreshList()
    return () => { alive.current = false; request.current?.abort() }
  }, [])
  useEffect(() => {
    const warn = e => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function changeBrief(key, value) {
    setBrief(current => ({ ...current, [key]: value }))
    setDirty(true); setNotice(''); if (draft) setBriefChanged(true)
  }
  function changeDraft(update) { setDraft(update); setDirty(true); setNotice('') }
  async function startNew() {
    if (dirty && !await psConfirmDialog('Discard your unsaved changes and start a new agreement?')) return
    setBrief({ ...EMPTY }); setDraft(null); setDraftId(null); setDirty(false); setBriefChanged(false); setError(''); setNotice(''); setTab('edit')
  }
  async function run(action, task) {
    if (busy) return
    setBusy(action); setError(''); setNotice('')
    const controller = new AbortController(); request.current = controller
    try { await task(controller.signal) }
    catch (e) { if (!controller.signal.aborted && alive.current) setError(getErrorMessage(e, 'The request failed. Please try again.')) }
    finally { if (!controller.signal.aborted && alive.current) setBusy('') }
  }
  async function generate(e) {
    e.preventDefault()
    if (brief.purpose.trim().length < 20) { setError('Describe your agreement in at least 20 characters.'); return }
    if (draft && !await psConfirmDialog('Generate a new version? This replaces the draft currently in the editor. Your saved version stays unchanged until you save.')) return
    await run('generate', async signal => {
      const { data } = await api.post('/agreements/generate', { ...brief, start_date: brief.start_date || null }, { signal, timeout: 85000 })
      if (!alive.current || signal.aborted) return
      setDraft(data); setDirty(true); setBriefChanged(false); setTab('edit')
      setNotice('Draft generated. Review the wording, missing details and suggestions before saving.')
    })
  }
  async function load(id) {
    if (!id || (dirty && !await psConfirmDialog('Discard your unsaved changes and open this saved draft?'))) return
    await run('load', async signal => {
      const { data } = await api.get(`/agreements/${id}`, { signal })
      if (!alive.current || signal.aborted) return
      setDraftId(data.id); setBrief({ ...EMPTY, ...data.brief, start_date: data.brief.start_date || '' }); setDraft(data.document)
      setDirty(false); setBriefChanged(false); setTab('edit')
    })
  }
  async function save() {
    if (!draft || briefChanged) return
    if (!draft.title.trim() || draft.sections.some(s => !s.heading.trim() || !s.body.trim())) {
      setError('Fill in the draft title and every section heading and body before saving.'); return
    }
    await run('save', async signal => {
      const body = { brief: { ...brief, start_date: brief.start_date || null }, document: draft }
      const { data } = draftId
        ? await api.put(`/agreements/${draftId}`, body, { signal })
        : await api.post('/agreements', body, { signal })
      if (!alive.current || signal.aborted) return
      setDraftId(data.id); setDirty(false); setNotice('Draft saved to your account.'); await refreshList()
    })
  }
  async function remove() {
    if (!draftId || !await psConfirmDialog('Delete this saved agreement draft?')) return
    await run('delete', async signal => {
      await api.delete(`/agreements/${draftId}`, { signal })
      if (!alive.current || signal.aborted) return
      setDraftId(null); setDraft(null); setBrief({ ...EMPTY }); setDirty(false); setBriefChanged(false)
      setNotice('Draft deleted.'); await refreshList()
    })
  }
  function download() {
    const url = URL.createObjectURL(new Blob([textOf(draft)], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url
    link.download = (draft.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'agreement') + '.txt'
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function printDraft() {
    const win = window.open('', '_blank', 'width=850,height=900')
    if (!win) { setError('Allow pop-ups to print the draft, or download it as text.'); return }
    win.opener = null
    win.document.write('<!doctype html><html><head><title>Agreement draft</title><style>body{font:12pt Georgia,serif;line-height:1.6;margin:40px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}@page{margin:20mm}</style></head><body><pre id="draft"></pre></body></html>')
    win.document.close()
    win.document.getElementById('draft').textContent = textOf(draft)
    win.focus(); win.print()
  }
  function addSuggestion(index) {
    const item = draft.suggestions[index]
    if (!item.proposed_clause || draft.sections.length >= 30) return
    changeDraft({ ...draft, sections: [...draft.sections, { heading: item.title, body: item.proposed_clause }], suggestions: draft.suggestions.filter((_, i) => i !== index) })
    setNotice('Suggested clause added at the end of your draft. Review it for consistency.')
  }
  function field(label, key, maxLength, placeholder = '', type = 'text') {
    return <div className="form-group"><label className="label" htmlFor={`agreement-${key}`}>{label}</label>
      <input className="input" id={`agreement-${key}`} type={type} value={brief[key]} maxLength={maxLength} placeholder={placeholder}
        onChange={e => changeBrief(key, e.target.value)} /></div>
  }
  const placeholders = draft ? (textOf(draft).match(/\[[^\]\n]+\]/g) || []).length : 0

  return <div className="page-container agreement-builder animate-fade-in">
    <header className="agreement-builder__header"><div>
      <h1>Create an agreement</h1><p>Start with your needs. Shape the terms with AI suggestions.</p></div>
      <button className="btn btn--ghost" onClick={startNew} disabled={!!busy}>New agreement</button></header>
    <div className="agreement-library"><label htmlFor="saved-agreements">Your saved drafts</label>
      <select id="saved-agreements" className="input" value={draftId || ''} onChange={e => load(e.target.value)} disabled={!!busy}>
        <option value="">Choose a saved draft…</option>{saved.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select><span>{dirty ? 'Unsaved changes' : draftId ? 'Saved' : 'New draft'}</span></div>
    {listError && <p role="alert">{listError} <button className="btn btn--ghost btn--sm" onClick={refreshList}>Retry</button></p>}
    {error && <p className="alert alert--error" role="alert">{error}</p>}
    {notice && <p className="agreement-notice" role="status">{notice}</p>}
    <div className="agreement-builder__grid">
      <form className="agreement-card agreement-brief" onSubmit={generate}>
        <h2>1. Tell us what you need</h2>
        <fieldset disabled={!!busy}>
          <div className="agreement-form-row"><div className="form-group"><label className="label" htmlFor="agreement-type">Agreement type</label>
            <select className="input" id="agreement-type" value={brief.agreement_type} onChange={e => changeBrief('agreement_type', e.target.value)}>{TYPES.map(type => <option key={type}>{type}</option>)}</select></div>
            <div className="form-group"><label className="label" htmlFor="agreement-language">Language</label><select className="input" id="agreement-language" value={brief.language} onChange={e => changeBrief('language', e.target.value)}><option>English</option><option>Bahasa Melayu</option></select></div></div>
          {brief.agreement_type === 'Other' && <div className="form-group"><label className="label" htmlFor="agreement-custom-type">Describe the type</label><input className="input" id="agreement-custom-type" required maxLength={120} value={brief.custom_type} onChange={e => changeBrief('custom_type', e.target.value)} /></div>}
          {field('Country / state (optional)', 'jurisdiction', 200, 'e.g. Malaysia, Selangor')}
          <div className="agreement-form-row">{field('First party (optional)', 'party_one', 300, 'Name and role')}{field('Second party (optional)', 'party_two', 300, 'Name and role')}</div>
          <div className="form-group"><label className="label" htmlFor="agreement-purpose">What should this agreement cover?</label>
            <p className="form-hint" id="agreement-purpose-hint">{HINTS[brief.agreement_type]}</p>
            <textarea className="input" id="agreement-purpose" aria-describedby="agreement-purpose-hint" required minLength={20} maxLength={4000} rows={5} value={brief.purpose} onChange={e => changeBrief('purpose', e.target.value)} /></div>
          {field('Payment / financial terms (optional)', 'payment', 1500, 'Amount, currency, due date, deposit…')}
          <div className="agreement-form-row">{field('Start date (optional)', 'start_date', undefined, '', 'date')}{field('Duration (optional)', 'duration', 500, 'e.g. 12 months')}</div>
          <div className="form-group"><label className="label" htmlFor="agreement-special">Other requirements (optional)</label><textarea className="input" id="agreement-special" rows={3} maxLength={3000} value={brief.special_terms} onChange={e => changeBrief('special_terms', e.target.value)} placeholder="Cancellation, responsibilities, confidentiality…" /></div>
          <p className="form-hint">Unknown details will appear as [PLACEHOLDERS]. Your brief is processed by an AI service to generate the draft.</p>
          <button type="submit" className="btn btn--primary btn--full" disabled={!!busy}>{busy === 'generate' ? 'Creating your draft…' : draft ? 'Regenerate draft' : 'Generate draft & suggestions'}</button>
        </fieldset>
      </form>
      <div
        className={`agreement-output ${
          busy === 'generate' ? 'agreement-output--loading' : ''
        }`}
        aria-busy={busy === 'generate'}
      >
        {busy === 'generate' && (
        <div className="agreement-loading" role="status" aria-live="polite">
          <span className="agreement-loading__spinner" aria-hidden="true" />
          <h2>Preparing your agreement</h2>
          <p><p>We’re drafting your agreement and preparing suggestions. Please wait.</p></p>
        </div>
      )}
        {!draft ? <div className="agreement-card agreement-empty"><span className="agreement-empty__icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg></span><h2>Your agreement starts here</h2><p>Choose a type and describe the arrangement. You’ll get an editable draft, missing-detail checklist and suggested improvements.</p><ol><li>Describe the agreement</li><li>Review the AI draft</li><li>Edit, save and download</li></ol>{busy === 'generate' && <p role="status">Preparing your agreement…</p>}</div> : <>
          <div className="agreement-toolbar"><h2>2. Review your draft</h2><div><button className={`btn btn--sm ${tab === 'edit' ? 'btn--primary' : 'btn--ghost'}`} aria-pressed={tab === 'edit'} onClick={() => setTab('edit')}>Edit</button><button className={`btn btn--sm ${tab === 'preview' ? 'btn--primary' : 'btn--ghost'}`} aria-pressed={tab === 'preview'} onClick={() => setTab('preview')}>Preview</button></div></div>
          <p className="agreement-review-note">AI-generated starting draft—not a guarantee of legal validity. Resolve placeholders and obtain appropriate review before signing.</p>
          {briefChanged && <p className="agreement-notice">Your details changed. Regenerate the draft before saving to apply them.</p>}
          {(draft.missing_details.length > 0 || placeholders > 0) && <details className="agreement-card agreement-missing" open><summary>Details to resolve · {placeholders} placeholder{placeholders === 1 ? '' : 's'}</summary><ul>{draft.missing_details.map((item, i) => <li key={i}>{item}</li>)}</ul><small>This checklist reflects the last generation. Check it against your edits.</small></details>}
          {tab === 'edit' ? <fieldset className="agreement-card agreement-editor" disabled={!!busy}>
            <label className="label" htmlFor="draft-title">Agreement title</label><input id="draft-title" className="input" maxLength={200} value={draft.title} onChange={e => changeDraft({ ...draft, title: e.target.value })} />
            {draft.sections.map((section, index) => <div className="agreement-section" key={index}>
              <div className="agreement-section__head"><label htmlFor={`section-${index}`}>Section {index + 1}</label><button type="button" className="btn btn--danger-ghost btn--sm" disabled={draft.sections.length <= 1} onClick={async () => { if (await psConfirmDialog('Remove this section?')) changeDraft({ ...draft, sections: draft.sections.filter((_, i) => i !== index) }) }}>Remove</button></div>
              <input id={`section-${index}`} aria-label={`Section ${index + 1} heading`} className="input" maxLength={150} value={section.heading} onChange={e => changeDraft({ ...draft, sections: draft.sections.map((s, i) => i === index ? { ...s, heading: e.target.value } : s) })} />
              <textarea aria-label={`Section ${index + 1} text`} className="input" rows={5} maxLength={5000} value={section.body} onChange={e => changeDraft({ ...draft, sections: draft.sections.map((s, i) => i === index ? { ...s, body: e.target.value } : s) })} />
            </div>)}<button type="button" className="btn btn--ghost btn--sm" disabled={draft.sections.length >= 30} onClick={() => changeDraft({ ...draft, sections: [...draft.sections, { heading: 'Additional terms', body: '[Add your terms here]' }] })}>+ Add section</button>
          </fieldset> : <article className="agreement-card agreement-preview" ref={preview}><span className="agreement-eyebrow">DRAFT · FOR REVIEW</span><h2>{draft.title}</h2>{draft.sections.map((section, i) => <section key={i}><h3>
  {i + 1}. {section.heading.replace(/^\s*\d+(?:\.\d+)*[.)]?\s+/, '')}
</h3><p>{section.body}</p></section>)}</article>}
          <div className="agreement-actions"><button className="btn btn--primary" disabled={!!busy || briefChanged} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button><button className="btn btn--ghost" disabled={!!busy} onClick={download}>Download .txt</button><button className="btn btn--ghost" disabled={!!busy} onClick={printDraft}>Print / PDF</button><EmailButton endpoint="/agreements/email" body={draft} description="the current draft, including edits, missing details and optional suggestions" disabled={!!busy} />{draftId && <button className="btn btn--danger-ghost" disabled={!!busy} onClick={remove}>Delete draft</button>}</div>
          {draft.suggestions.length > 0 && <aside className="agreement-card agreement-suggestions"><h2>3. Suggestions to consider</h2><p>Optional improvements. Review wording before adding a clause.</p>{draft.suggestions.map((item, index) => <div className="agreement-suggestion" key={index}><h3>{item.title}</h3><p>{item.reason}</p>{item.proposed_clause && <><blockquote>{item.proposed_clause}</blockquote><button className="btn btn--ghost btn--sm" disabled={!!busy || draft.sections.length >= 30} onClick={() => addSuggestion(index)}>Add clause to draft</button></>}</div>)}</aside>}
        </>}
      </div>
    </div>
    <p className="agreement-footnote">Save before leaving this page. Downloaded drafts include only the agreement text; suggestions remain in your saved draft.</p>
  </div>
}
