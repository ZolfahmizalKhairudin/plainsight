import PageIntro from '../components/PageIntro'
import { useAuth } from '../AuthContext'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { sectionTitle, normalizeAgreement, insertBeforeSignatures, moveAgreementSection, isSignatureSection } from '../services/agreementSections'
import EmailButton from '../components/EmailButton'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../services/api'
import './CreateAgreement.css'
import './AgreementWorkspace.css'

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
const textOf = doc => `${doc.title}\n\nDRAFT — FOR REVIEW\n\n${doc.sections.map((s,i) => `${i+1}. ${sectionTitle(s.heading, i)}\n${s.body}`).join('\n\n')}\n`

export default function CreateAgreement() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const recoveryKey = `plainsight.agreementRecovery.${user.id}`
  const [recovery, setRecovery] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem(recoveryKey))
      if (stored?.owner === user.id && Date.now() - stored.at < 86400000) return stored
      sessionStorage.removeItem(recoveryKey)
      return null
    } catch { return null }
  })
  const requestedDraft = searchParams.get('draft')
  const fromHistory = searchParams.get('from') === 'history'
  const resolvedDraft = useRef(null)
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
  const [briefOpen, setBriefOpen] = useState(true)
  const [sectionIndex, setSectionIndex] = useState(0)
  const [dragIndex, setDragIndex] = useState(null)
  const [dropIndex, setDropIndex] = useState(null)
  const outline = useRef(null)
  const [listError, setListError] = useState('')
  const request = useRef(null)
  const alive = useRef(true)
  const preview = useRef(null)
  const workspace = useRef(null)
  const revealWorkspace = () => requestAnimationFrame(() => workspace.current?.scrollIntoView({ block: 'start' }))

  useEffect(() => {
    const preserve = () => {
      if (!dirty) return
      try { sessionStorage.setItem(recoveryKey, JSON.stringify({owner:user.id,at:Date.now(),brief,draft,draftId,briefChanged,sectionIndex})) } catch { /* Browser storage may be unavailable. */ }
    }
    window.addEventListener('session:ending', preserve)
    return () => window.removeEventListener('session:ending', preserve)
  }, [dirty, brief, draft, draftId, briefChanged, sectionIndex, recoveryKey, user.id])
  async function restoreRecovery() {
    if (dirty && !await psConfirmDialog('Replace your current unsaved changes with the recovered work?')) return
    request.current?.abort()
    resolvedDraft.current = requestedDraft
    setBrief(recovery.brief); setDraft(recovery.draft); setDraftId(recovery.draftId)
    setBriefChanged(recovery.briefChanged); setSectionIndex(recovery.sectionIndex || 0)
    setDirty(true); setTab('edit'); setBriefOpen(!recovery.draft)
    sessionStorage.removeItem(recoveryKey); setRecovery(null)
    setNotice('Unsaved work restored. Save your draft to keep it in History.')
  }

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

  useEffect(() => {
    if (!requestedDraft || resolvedDraft.current === requestedDraft) return
    if (!/^[1-9][0-9]{0,18}$/.test(requestedDraft)) {setError('Invalid draft link. Open the draft again from History.');return}
    load(requestedDraft, searchParams.get('view') === 'preview' ? 'preview' : 'edit')
  }, [requestedDraft])
  function clearDraftLink() {
    resolvedDraft.current = null
    setSearchParams(previous => {const next = new URLSearchParams(previous);next.delete('draft');next.delete('view');return next}, {replace:true})
  }
  function changeBrief(key, value) {
    setBrief(current => ({ ...current, [key]: value }))
    setDirty(true); setNotice(''); if (draft) setBriefChanged(true)
  }
  function changeDraft(update) { setDraft(update); setDirty(true); setNotice('') }
  async function startNew() {
    if (dirty && !await psConfirmDialog('Discard your unsaved changes and start a new agreement?')) return
    clearDraftLink()
    setBrief({ ...EMPTY }); setDraft(null); setDraftId(null); setDirty(false); setBriefChanged(false); setError(''); setNotice(''); setTab('edit'); setBriefOpen(true); setSectionIndex(0)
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
      setDraft(normalizeAgreement(data)); setDirty(true); setBriefChanged(false); setTab('edit'); setBriefOpen(false); setSectionIndex(0); revealWorkspace()
      setNotice('Draft generated. Review the wording, missing details and suggestions before saving.')
    })
  }
  async function load(id, initialTab = 'edit') {
    if (!id || (dirty && !await psConfirmDialog('Discard your unsaved changes and open this saved draft?'))) return
    await run('load', async signal => {
      const { data } = await api.get(`/agreements/${id}`, { signal })
      if (!alive.current || signal.aborted) return
      setDraftId(data.id); setBrief({ ...EMPTY, ...data.brief, start_date: data.brief.start_date || '' }); setDraft(normalizeAgreement(data.document))
      setDirty(false); setBriefChanged(false); setTab(initialTab); setBriefOpen(false); setSectionIndex(0); revealWorkspace()
      resolvedDraft.current = String(data.id)
      if (requestedDraft) setSearchParams(previous => {const next = new URLSearchParams(previous);next.set('draft', String(data.id));next.set('view', initialTab);return next}, {replace:true})
    })
  }
  async function save() {
    if (!draft || briefChanged) return
    if (!draft.title.trim() || draft.sections.some(s => !s.heading.trim() || !s.body.trim())) {
      setError('Fill in the draft title and every section heading and body before saving.')
      setTab('edit'); setSectionIndex(Math.max(0, draft.sections.findIndex(s => !s.heading.trim() || !s.body.trim())))
      return
    }
    await run('save', async signal => {
      const body = { brief: { ...brief, start_date: brief.start_date || null }, document: normalizeAgreement(draft) }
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
      clearDraftLink()
      setDraftId(null); setDraft(null); setBrief({ ...EMPTY }); setDirty(false); setBriefChanged(false); setBriefOpen(true); setSectionIndex(0)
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
    const clause = { heading: sectionTitle(item.title), body: item.proposed_clause }
    const sections = insertBeforeSignatures(draft.sections, clause, true)
    changeDraft({ ...draft, sections, suggestions: draft.suggestions.filter((_, i) => i !== index) })
    setSectionIndex(sections.indexOf(clause)); setTab('edit')
    setNotice(draft.sections.some(isSignatureSection) ? 'Suggested clause added before signatures. Review it before saving.' : 'Suggested clause added. Review it before saving.')
  }
  function field(label, key, maxLength, placeholder = '', type = 'text') {
    return <div className="form-group">

<label className="label" htmlFor={`agreement-${key}`}>{label}</label>
      <input className="input" id={`agreement-${key}`} type={type} value={brief[key]} maxLength={maxLength} placeholder={placeholder}
        onChange={e => changeBrief(key, e.target.value)} /></div>
  }
  const placeholders = draft ? (textOf(draft).match(/\[[^\]\n]+\]/g) || []).length : 0

  const activeIndex = draft ? Math.min(sectionIndex, draft.sections.length - 1) : 0
  const section = draft?.sections[activeIndex]
  const missingCount = draft ? Math.max(draft.missing_details.length, placeholders) : 0
  function updateSection(key, value) {
    changeDraft({ ...draft, sections: draft.sections.map((item, i) => i === activeIndex ? { ...item, [key]: value } : item) })
  }
  async function removeSection() {
    if (draft.sections.length <= 1 || !await psConfirmDialog('Remove this section?')) return
    changeDraft({ ...draft, sections: draft.sections.filter((_, i) => i !== activeIndex) })
    setSectionIndex(Math.max(0, activeIndex - 1))
  }
  function addSection() {
    if (draft.sections.length >= 30) return
    const clause = { heading: 'Additional terms', body: '[Add your terms here]' }
    const sections = insertBeforeSignatures(draft.sections, clause)
    changeDraft({ ...draft, sections })
    setSectionIndex(sections.indexOf(clause)); setTab('edit')
  }
  function moveSection(from, to) {
    if (busy) return
    const sections = moveAgreementSection(draft.sections, from, to)
    if (sections === draft.sections) return
    const selected = draft.sections[activeIndex]
    changeDraft({ ...draft, sections })
    setSectionIndex(sections.indexOf(selected))
  }
  useEffect(() => {
    const list = outline.current
    const selected = list?.children[activeIndex]
    if (!selected || list.clientHeight === 0) return
    const bounds = list.getBoundingClientRect(), item = selected.getBoundingClientRect()
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom
  }, [activeIndex, draft?.sections.length, tab])
  const tabs = [{ id:'edit', label:'Edit draft' }, { id:'preview', label:'Full preview' }, { id:'missing', label:'To complete', count:missingCount }, { id:'suggestions', label:'Suggestions', count:draft?.suggestions.length || 0 }]

  return <div className={`page-container agreement-builder agreement-workspace${draft ? ' agreement-workspace--has-draft' : ''} animate-fade-in`}>
    {recovery && <div className="alert" role="status" style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center',marginBottom:16}}>
      <span>Unsaved agreement work from your previous session is available.</span>
      <button type="button" className="btn btn--primary btn--sm" onClick={restoreRecovery}>Restore unsaved work</button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={()=>{sessionStorage.removeItem(recoveryKey);setRecovery(null)}}>Discard recovery</button>
    </div>}
    {fromHistory && <Link to="/results?type=drafts" className="back-link" onClick={async e => {
      if (!dirty || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
      e.preventDefault()
      if (await psConfirmDialog('Discard your unsaved changes and return to History?')) navigate('/results?type=drafts')
    }}>← Back to History</Link>}
    <PageIntro eyebrow="A starting point, made yours" title="Create an agreement" description={draft ? 'Review and refine your agreement, one section at a time.' : 'Describe what you need. We’ll help you shape the terms.'}>
      <button className="btn btn--ghost" onClick={startNew} disabled={!!busy}>New agreement</button></PageIntro>
    <div className="agreement-library"><label htmlFor="saved-agreements">Your saved drafts</label>
      <select id="saved-agreements" className="input" value={draftId || ''} onChange={e => load(e.target.value)} disabled={!!busy}>
        <option value="">Choose a saved draft…</option>{saved.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select>
      <span className={dirty ? 'agreement-save-state agreement-save-state--dirty' : 'agreement-save-state'}>{dirty ? 'Unsaved changes' : draftId ? 'Saved' : 'New draft'}</span></div>
    {listError && <p role="alert">{listError} <button className="btn btn--ghost btn--sm" onClick={refreshList}>Retry</button></p>}
    {error && <p className="alert alert--error" role="alert">{error}</p>}
    {notice && <p className="agreement-notice workspace-notice" role="status">{notice}</p>}
    {draft && <div className="agreement-brief-summary">
      <div><span className="agreement-eyebrow">YOUR BRIEF</span><strong>{brief.agreement_type === 'Other' ? brief.custom_type || 'Other' : brief.agreement_type} <span>· {brief.language}</span></strong><p>{brief.purpose || 'Your saved agreement details'}</p></div>
      <button type="button" className="btn btn--ghost btn--sm" aria-expanded={briefOpen} aria-controls="agreement-brief-form" disabled={!!busy} onClick={() => setBriefOpen(v => !v)}>{briefOpen ? 'Close brief' : 'Edit brief'}</button>
    </div>}
    <div className={draft ? 'agreement-workflow agreement-workflow--draft' : 'agreement-workflow'}>
      {briefOpen && <form id="agreement-brief-form" className="agreement-card agreement-brief" onSubmit={generate}>
        <div className="agreement-brief-heading"><h2>{draft ? 'Edit your brief' : 'Tell us what you need'}</h2><p>Choose a type and describe the arrangement. Add extra details when you have them.</p></div>
        <fieldset disabled={!!busy}>
          <div className="agreement-form-row"><div className="form-group"><label className="label" htmlFor="agreement-type">Agreement type</label>
            <select className="input" id="agreement-type" value={brief.agreement_type} onChange={e => changeBrief('agreement_type', e.target.value)}>{TYPES.map(type => <option key={type}>{type}</option>)}</select></div>
            <div className="form-group"><label className="label" htmlFor="agreement-language">Language</label><select className="input" id="agreement-language" value={brief.language} onChange={e => changeBrief('language', e.target.value)}><option>English</option><option>Bahasa Melayu</option></select></div></div>
          {brief.agreement_type === 'Other' && <div className="form-group"><label className="label" htmlFor="agreement-custom-type">Describe the type</label><input className="input" id="agreement-custom-type" required maxLength={120} value={brief.custom_type} onChange={e => changeBrief('custom_type', e.target.value)} /></div>}
          <div className="form-group"><label className="label" htmlFor="agreement-purpose">What should this agreement cover?</label><p className="form-hint" id="agreement-purpose-hint">{HINTS[brief.agreement_type]}</p>
            <textarea className="input" id="agreement-purpose" aria-describedby="agreement-purpose-hint" required minLength={20} maxLength={4000} rows={4} value={brief.purpose} onChange={e => changeBrief('purpose', e.target.value)} /></div>
          <details className="agreement-optional"><summary>More details <span>Parties, dates, payment and other terms</span></summary><div>
            {field('Country / state (optional)', 'jurisdiction', 200, 'e.g. Malaysia, Selangor')}
            <div className="agreement-form-row">{field('First party (optional)', 'party_one', 300, 'Name and role')}{field('Second party (optional)', 'party_two', 300, 'Name and role')}</div>
            {field('Payment / financial terms (optional)', 'payment', 1500, 'Amount, currency, due date, deposit…')}
            <div className="agreement-form-row">{field('Start date (optional)', 'start_date', undefined, '', 'date')}{field('Duration (optional)', 'duration', 500, 'e.g. 12 months')}</div>
            <div className="form-group"><label className="label" htmlFor="agreement-special">Other requirements (optional)</label><textarea className="input" id="agreement-special" rows={3} maxLength={3000} value={brief.special_terms} onChange={e => changeBrief('special_terms', e.target.value)} /></div>
          </div></details>
          <p className="form-hint">Unknown details appear as [PLACEHOLDERS]. Review all generated wording before use.</p>
          <button type="submit" className="btn btn--primary btn--full" disabled={!!busy}>{busy === 'generate' ? 'Creating your draft…' : draft ? 'Regenerate draft' : 'Generate draft & suggestions'}</button>
        </fieldset>
      </form>}
      <div ref={workspace} className={`agreement-output ${busy === 'generate' ? 'agreement-output--loading' : ''}`} aria-busy={busy === 'generate'}>
        {busy === 'generate' && <div className="agreement-loading" role="status" aria-live="polite"><span className="agreement-loading__spinner" aria-hidden="true" /><h2>Preparing your agreement</h2><p>We’re drafting your agreement and preparing suggestions. Please wait.</p></div>}
        {!draft ? <div className="agreement-card agreement-empty"><span className="agreement-empty__icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg></span><h2>Your agreement starts here</h2><p>You’ll get an editable draft, a checklist of details to complete and optional suggestions, all in one workspace.</p><ol><li>Describe the agreement</li><li>Review one section at a time</li><li>Save, download or send a copy</li></ol></div> : <>
          <div className="workspace-toolbar">
            <div className="workspace-toolbar__meta"><h2>Your draft</h2><span>{draft.sections.length} sections</span></div>
            <div className="agreement-actions workspace-actions"><button className="btn btn--primary btn--sm" disabled={!!busy || briefChanged} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button><button className="btn btn--ghost btn--sm" disabled={!!busy} onClick={download}>Download .txt</button><button className="btn btn--ghost btn--sm" disabled={!!busy} onClick={printDraft}>Print / PDF</button><EmailButton small endpoint="/agreements/email" body={normalizeAgreement(draft)} description="the complete current draft, including all sections, edits, missing details and suggestions" disabled={!!busy} />{draftId && <button className="btn btn--danger-ghost btn--sm" disabled={!!busy} onClick={remove}>Delete draft</button>}</div>
          </div>
          <div className="workspace-tabs" role="group" aria-label="Draft views">{tabs.map(item => <button key={item.id} type="button" className={tab === item.id ? 'workspace-tab workspace-tab--active' : 'workspace-tab'} aria-pressed={tab === item.id} onClick={() => setTab(item.id)}>{item.label}{item.count !== undefined && <span>{item.count}</span>}</button>)}</div>
          {briefChanged && <p className="agreement-notice">Your brief changed. Regenerate the draft before saving to apply those changes. <button className="workspace-text-link" onClick={() => setBriefOpen(true)}>Edit brief</button></p>}
          {tab === 'edit' && <div className="workspace-editor-layout">
            <aside className="agreement-card workspace-outline"><div className="workspace-outline__head"><div><h3>Sections</h3><p className="workspace-reorder-hint">Drag to reorder</p></div><button type="button" className="btn btn--ghost btn--sm" disabled={!!busy || draft.sections.length >= 30} onClick={addSection} aria-label="Add section">+</button></div>
              <div ref={outline} className="workspace-section-list" role="group" aria-label="Agreement sections">{draft.sections.map((item, i) => <button key={i} type="button" className={`workspace-section-link${activeIndex === i ? ' workspace-section-link--active' : ''}${dragIndex === i ? ' workspace-section-link--dragging' : ''}${dropIndex === i && dragIndex !== i ? ' workspace-section-link--drop' : ''}`} draggable={!busy} onDragStart={e => { setDragIndex(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('application/x-plainsight-section', String(i)) }} onDragOver={e => { if (dragIndex !== null && !busy) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropIndex(i) } }} onDrop={e => { e.preventDefault(); if (dragIndex !== null) moveSection(dragIndex, i); setDragIndex(null); setDropIndex(null) }} onDragEnd={() => { setDragIndex(null); setDropIndex(null) }} aria-pressed={activeIndex === i} onClick={() => setSectionIndex(i)}><span>{String(i + 1).padStart(2, '0')}</span><strong>{sectionTitle(item.heading, i) || 'Untitled section'}</strong><span className="workspace-drag-handle" aria-hidden="true" title="Drag to reorder">⠿</span>{/\[[^\]\n]+\]/.test(item.body) && <i aria-label="Contains placeholders" title="Contains placeholders" />}</button>)}</div>
              <label className="label workspace-mobile-label" htmlFor="workspace-section-select">Jump to section</label><select className="input workspace-section-select" id="workspace-section-select" value={activeIndex} onChange={e => setSectionIndex(Number(e.target.value))}>{draft.sections.map((item, i) => <option key={i} value={i}>{i + 1}. {sectionTitle(item.heading, i) || 'Untitled section'}</option>)}</select>
            </aside>
            <fieldset className="agreement-card agreement-editor workspace-section-editor" disabled={!!busy}>
              <div className="workspace-title-field"><label className="label" htmlFor="draft-title">Agreement title</label><input id="draft-title" className="input" maxLength={200} value={draft.title} onChange={e => changeDraft({ ...draft, title: e.target.value })} /></div>
              {section && <div className="workspace-current-section">
                <div className="agreement-section__head"><label htmlFor={`section-${activeIndex}`}>Section {activeIndex + 1} of {draft.sections.length}</label><button type="button" className="btn btn--danger-ghost btn--sm" disabled={draft.sections.length <= 1} onClick={removeSection}>Remove section</button></div>
                <input id={`section-${activeIndex}`} aria-label={`Section ${activeIndex + 1} heading`} className="input workspace-heading-input" maxLength={150} value={section.heading} onChange={e => updateSection('heading', e.target.value)} />
                <div className="workspace-order-controls" role="group" aria-label="Reorder current section">
                  <label htmlFor="workspace-section-position">Position</label>
                  <select id="workspace-section-position" className="input" value={activeIndex} onChange={e => moveSection(activeIndex, Number(e.target.value))}>{draft.sections.map((_, i) => <option key={i} value={i}>{i + 1} of {draft.sections.length}</option>)}</select>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={activeIndex === 0} onClick={() => moveSection(activeIndex, activeIndex - 1)} aria-label="Move section up" title="Move section up">↑</button>
                  <button type="button" className="btn btn--ghost btn--sm" disabled={activeIndex === draft.sections.length - 1} onClick={() => moveSection(activeIndex, activeIndex + 1)} aria-label="Move section down" title="Move section down">↓</button>
                </div>
                <label className="label workspace-body-label" htmlFor="workspace-section-body">Section wording</label><textarea id="workspace-section-body" aria-label={`Section ${activeIndex + 1} text`} className="input" rows={8} maxLength={5000} value={section.body} onChange={e => updateSection('body', e.target.value)} />
                <div className="workspace-section-footer"><button type="button" className="btn btn--ghost btn--sm" disabled={activeIndex === 0} onClick={() => setSectionIndex(i => Math.max(0, i - 1))}>← Previous</button><span>{activeIndex + 1} / {draft.sections.length}</span><button type="button" className="btn btn--ghost btn--sm" disabled={activeIndex >= draft.sections.length - 1} onClick={() => setSectionIndex(i => Math.min(draft.sections.length - 1, i + 1))}>Next →</button></div>
              </div>}
            </fieldset>
          </div>}
          {tab === 'preview' && <article className="agreement-card agreement-preview workspace-pane" ref={preview} tabIndex={0} aria-label="Full agreement preview"><span className="agreement-eyebrow">DRAFT · FOR REVIEW</span><h2>{draft.title}</h2>{draft.sections.map((item, i) => <section key={i}><h3>{i + 1}. {sectionTitle(item.heading, i)}</h3><p>{item.body}</p></section>)}</article>}
          {tab === 'missing' && <section className="agreement-card workspace-pane" tabIndex={0} aria-label="Details to complete"><h2>Details to complete</h2><p className="workspace-panel-intro">{missingCount ? 'Resolve these details and review any [PLACEHOLDERS] before using the agreement.' : 'No missing details were listed. Review the wording and confirm that all terms are complete.'}</p>{draft.missing_details.length > 0 && <ul className="workspace-checklist">{draft.missing_details.map((item, i) => <li key={i}>{item}</li>)}</ul>}{draft.sections.map((item, i) => /\[[^\]\n]+\]/.test(item.body) ? <button key={i} type="button" className="workspace-detail-link" onClick={() => {setSectionIndex(i);setTab('edit')}}>Review section {i + 1}: {sectionTitle(item.heading, i) || 'Untitled section'} →</button> : null)}<p className="form-hint">The checklist comes from the last generation; compare it with your edits.</p></section>}
          {tab === 'suggestions' && <section className="agreement-card agreement-suggestions workspace-pane" tabIndex={0} aria-label="Agreement suggestions"><h2>Suggestions to consider</h2><p className="workspace-panel-intro">Optional improvements. Review the wording before adding a clause.</p>{!draft.suggestions.length && <p className="workspace-panel-intro">No suggestions are pending. You can add your own section from Edit draft.</p>}{draft.suggestions.map((item, index) => <div className="agreement-suggestion" key={index}><h3>{item.title}</h3><p>{item.reason}</p>{item.proposed_clause && <><blockquote>{item.proposed_clause}</blockquote><button className="btn btn--ghost btn--sm" disabled={!!busy || draft.sections.length >= 30} onClick={() => addSuggestion(index)}>Add clause to draft</button></>}</div>)}</section>}
          <p className="agreement-review-note workspace-review-note">AI-generated draft for review. Complete placeholders and obtain appropriate advice before signing. Saving and exporting include every section.</p>
        </>}
      </div>
    </div>
    <p className="agreement-footnote">Save before leaving. Download and print include the full agreement; suggestions remain in your saved draft.</p>
  </div>
}
