import PressButton, { PressLink } from '../components/PressButton'
import { GlassAction, GlassPanel } from '../components/GlassControls'
import LoadingSkeleton, { SkeletonBlock, SkeletonStatus } from '../components/LoadingSkeleton'
import SelectionRail from '../components/SelectionRail'
import useAgreementRecovery from '../services/useAgreementRecovery'
import { streamRequest } from '../services/progress'
import TaskProgress from '../components/TaskProgress'
import PageIntro from '../components/PageIntro'
import { useAuth } from '../AuthContext'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import {
  sectionTitle,
  normalizeAgreement,
  insertBeforeSignatures,
  moveAgreementSection,
  isSignatureSection,
} from '../services/agreementSections'
import EmailButton from '../components/EmailButton'
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../services/api'
import './CreateAgreement.css'
import './AgreementWorkspace.css'

const TYPES = [
  'Tenancy',
  'Freelance / services',
  'Non-disclosure',
  'Employment',
  'Sale of goods',
  'Partnership',
  'Other',
]
const EMPTY = {
  agreement_type: 'Tenancy',
  custom_type: '',
  language: 'English',
  jurisdiction: '',
  party_one: '',
  party_two: '',
  start_date: '',
  purpose: '',
  payment: '',
  duration: '',
  special_terms: '',
  details: {},
}
const HINTS = {
  Tenancy: 'Describe the property, permitted use, rent, deposit and responsibilities for maintenance.',
  'Freelance / services': 'Describe the work, deliverables, milestones, approval process and revision limits.',
  'Non-disclosure': 'Describe what is confidential, why it is shared, who receives it and permitted uses.',
  Employment: 'Describe the role, duties, work location, hours, compensation and proposed start date.',
  'Sale of goods': 'Describe the goods, quantity, quality, delivery, price and acceptance arrangements.',
  Partnership: 'Describe the venture, contributions, responsibilities, decision-making and profit sharing.',
  Other: 'Describe what each party will do and what you want this agreement to achieve.',
}
const DETAIL_FIELDS = {
  Tenancy: [
    ['premises', 'Property and permitted use', 'Full address, included areas and permitted use'],
    ['maintenance', 'Repairs and maintenance', 'Who handles routine repairs, damage and utilities?'],
    ['handover', 'Deposit and handover', 'Inventory, condition, deposit deductions and return process'],
  ],
  'Freelance / services': [
    ['deliverables', 'Deliverables and milestones', 'Specific outputs, dates and dependencies'],
    ['acceptance', 'Approval and revisions', 'Who approves, how feedback is given and revision limits'],
    ['ownership', 'Ownership and use', 'Existing tools, final deliverables and intended use rights'],
  ],
  'Non-disclosure': [
    ['information', 'Information and purpose', 'What is shared, why, and permitted recipients'],
    ['exceptions', 'Exceptions and required disclosures', 'Public information, prior knowledge and disclosure process'],
    ['return', 'Return or destruction', 'How information is returned or deleted'],
  ],
  Employment: [
    ['role', 'Role and working arrangements', 'Duties, reporting, location and hours'],
    ['benefits', 'Compensation and benefits', 'Salary, payment cycle, agreed benefits and leave'],
    ['review', 'Local review points', 'Known local requirements or unresolved employment terms'],
  ],
  'Sale of goods': [
    ['goods', 'Goods and specifications', 'Quantity, quality, description and included items'],
    ['delivery', 'Delivery and risk', 'Location, timing, delivery cost and handover'],
    ['acceptance', 'Acceptance and returns', 'Inspection, defects, returns and warranty arrangements'],
  ],
  Partnership: [
    ['contributions', 'Contributions and ownership', 'Money, property, work and proposed shares'],
    ['decisions', 'Decisions and authority', 'Voting, authority to commit the venture and records'],
    ['exit', 'Profit, loss and exit', 'Distribution, losses, withdrawal and winding up'],
  ],
}
const textOf = doc => {
  const parts = [
    doc.title,
    'DRAFT — FOR REVIEW',
    ...doc.sections.flatMap((section, i) => [`${i + 1}. ${sectionTitle(section.heading, i)}`, section.body]),
  ]
  if (doc.missing_details?.length) parts.push('DETAILS TO COMPLETE — REVIEW NOTES', ...doc.missing_details)
  if (doc.quality) {
    parts.push('REVIEW CHECKS — NOT PART OF THE AGREED TERMS')
    if (doc.quality.ai_review === 'stale')
      parts.push('The wording changed after the last review. Recheck the current draft.')
    parts.push(...doc.quality.issues.flatMap(issue => [issue.level.toUpperCase() + ': ' + issue.title, issue.detail]))
  }
  if (doc.suggestions?.length)
    parts.push(
      'OPTIONAL SUGGESTIONS — NOT PART OF THE AGREED TERMS',
      ...doc.suggestions.flatMap(item => [item.title, item.reason, item.proposed_clause || ''])
    )
  parts.push('This is a draft for review. It is not a signed or legally approved agreement.')
  return parts.join('\n\n') + '\n'
}

export default function CreateAgreement() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const requestedDraft = searchParams.get('draft')
  const fromHistory = searchParams.get('from') === 'history'
  const resolvedDraft = useRef(null)
  const [brief, setBrief] = useState({ ...EMPTY })
  const [draft, setDraft] = useState(null)
  const [draftId, setDraftId] = useState(null)
  const [savedVersion, setSavedVersion] = useState(null)
  const [freshStart, setFreshStart] = useState(false)
  const [progress, setProgress] = useState([])
  const [versions, setVersions] = useState([])
  const [saved, setSaved] = useState(null)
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

  const checkpoint = useAgreementRecovery({
    owner: user.id,
    context: draftId ? `draft-${draftId}` : requestedDraft ? `draft-${requestedDraft}` : 'new',
    state: { brief, draft, draftId, savedVersion, briefChanged, sectionIndex },
    dirty,
    enabled: !busy && (!requestedDraft || Number(requestedDraft) === draftId),
    allowLatest: !freshStart,
    onRestore: state => {
      if (!state?.brief || (state.draft && !Array.isArray(state.draft.sections))) return
      setBrief({ ...EMPTY, ...state.brief })
      setDraft(state.draft ? normalizeAgreement(state.draft) : null)
      setDraftId(state.draftId || null)
      if (state.savedVersion) setSavedVersion(state.savedVersion)
      setBriefChanged(!!state.briefChanged)
      setSectionIndex(state.sectionIndex || 0)
      setDirty(true)
      setTab('edit')
      setBriefOpen(!state.draft)
    },
  })
  useEffect(() => {
    if (!draftId) {
      setVersions([])
      return
    }
    const controller = new AbortController()
    api
      .get(`/agreements/${draftId}/versions`, { signal: controller.signal })
      .then(({ data }) => setVersions(data))
      .catch(() => {})
    return () => controller.abort()
  }, [draftId, savedVersion])
  async function refreshList() {
    try {
      const { data } = await api.get('/agreements')
      if (alive.current) {
        setSaved(data)
        setListError('')
      }
    } catch (e) {
      if (alive.current) setListError(getErrorMessage(e, 'Could not load saved drafts.'))
    }
  }
  useEffect(() => {
    alive.current = true
    refreshList()
    return () => {
      alive.current = false
      request.current?.abort()
    }
  }, [])
  useEffect(() => {
    const warn = e => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    if (!requestedDraft || resolvedDraft.current === requestedDraft) return
    if (!/^[1-9][0-9]{0,18}$/.test(requestedDraft)) {
      setError('Invalid draft link. Open the draft again from History.')
      return
    }
    load(requestedDraft, searchParams.get('view') === 'preview' ? 'preview' : 'edit')
  }, [requestedDraft])
  function clearDraftLink() {
    resolvedDraft.current = null
    setSearchParams(
      previous => {
        const next = new URLSearchParams(previous)
        next.delete('draft')
        next.delete('view')
        return next
      },
      { replace: true }
    )
  }
  function changeBrief(key, value) {
    const next = { ...brief, [key]: value, ...(key === 'agreement_type' ? { details: {} } : {}) }
    checkpoint.protect({ brief: next, briefChanged: !!draft || briefChanged })
    setBrief(next)
    setDirty(true)
    setNotice('')
    if (draft) setBriefChanged(true)
  }
  function changeDraft(update) {
    const next = {
      ...update,
      quality: update.quality ? { ...update.quality, ai_review: 'stale', signature: '' } : null,
    }
    checkpoint.protect({ draft: next })
    setDraft(next)
    setDirty(true)
    setNotice('')
  }
  async function startNew() {
    if (dirty && !(await psConfirmDialog('Discard your unsaved changes and start a new agreement?'))) return
    if (!(await checkpoint.clear())) return
    clearDraftLink()
    setFreshStart(true)
    setSavedVersion(null)
    setBrief({ ...EMPTY })
    setDraft(null)
    setDraftId(null)
    setDirty(false)
    setBriefChanged(false)
    setError('')
    setNotice('')
    setTab('edit')
    setBriefOpen(true)
    setSectionIndex(0)
  }
  async function run(action, task) {
    if (busy) return
    setBusy(action)
    setError('')
    setNotice('')
    const controller = new AbortController()
    request.current = controller
    try {
      await task(controller.signal)
    } catch (e) {
      if (alive.current)
        setError(
          controller.signal.aborted
            ? 'Request cancelled. Your work is preserved.'
            : getErrorMessage(e, e.message || 'The request failed. Please try again.')
        )
    } finally {
      if (alive.current && request.current === controller) setBusy('')
    }
  }
  async function generate(e) {
    e.preventDefault()
    if (brief.purpose.trim().length < 20) {
      setError('Describe your agreement in at least 20 characters.')
      return
    }
    if (
      draft &&
      !(await psConfirmDialog(
        'Generate a new version? This replaces the draft currently in the editor. Your saved version stays unchanged until you save.'
      ))
    )
      return
    await run('generate', async signal => {
      setProgress([{ stage: 'brief', message: 'Sending your brief for drafting and review' }])
      const result = await streamRequest(
        '/agreements/generate/stream',
        { ...brief, start_date: brief.start_date || null },
        { signal, onStage: event => setProgress(previous => [...previous, event]) }
      )
      const data = result.document
      if (!alive.current || signal.aborted) return
      setDraft(normalizeAgreement(data))
      setDirty(true)
      setBriefChanged(false)
      setTab('edit')
      setBriefOpen(false)
      setSectionIndex(0)
      revealWorkspace()
      setNotice('Draft generated. Review the wording, missing details and suggestions before saving.')
    })
  }
  async function checkDraft(full) {
    await run('check', async signal => {
      const { data } = await api.post(
        full ? '/agreements/review' : '/agreements/check',
        { brief: { ...brief, start_date: brief.start_date || null }, document: normalizeAgreement(draft) },
        { signal, timeout: 65000 }
      )
      if (signal.aborted || !alive.current) return
      setDraft(current => ({ ...current, quality: data }))
      setDirty(true)
      setTab('missing')
      setNotice(
        full
          ? 'Full consistency review updated. Resolve the remaining checks before use.'
          : 'Current facts and structure checked. Contextual AI review is available separately.'
      )
    })
  }
  async function load(id, initialTab = 'edit') {
    if (!id || (dirty && !(await psConfirmDialog('Discard your unsaved changes and open this saved draft?')))) return
    await run('load', async signal => {
      const { data } = await api.get(`/agreements/${id}`, { signal })
      if (!alive.current || signal.aborted) return
      setDraftId(data.id)
      setSavedVersion(data.version)
      setBrief({ ...EMPTY, ...data.brief, start_date: data.brief.start_date || '' })
      setDraft(normalizeAgreement(data.document))
      setDirty(false)
      setBriefChanged(false)
      setTab(initialTab)
      setBriefOpen(false)
      setSectionIndex(0)
      revealWorkspace()
      resolvedDraft.current = String(data.id)
      if (requestedDraft)
        setSearchParams(
          previous => {
            const next = new URLSearchParams(previous)
            next.set('draft', String(data.id))
            next.set('view', initialTab)
            return next
          },
          { replace: true }
        )
    })
  }
  async function save() {
    if (!draft || briefChanged) return
    if (!draft.title.trim() || draft.sections.some(s => !s.heading.trim() || !s.body.trim())) {
      setError('Fill in the draft title and every section heading and body before saving.')
      setTab('edit')
      setSectionIndex(
        Math.max(
          0,
          draft.sections.findIndex(s => !s.heading.trim() || !s.body.trim())
        )
      )
      return
    }
    await run('save', async signal => {
      const body = {
        brief: { ...brief, start_date: brief.start_date || null },
        document: normalizeAgreement(draft),
        expected_version: savedVersion,
      }
      const { data } = draftId
        ? await api.put(`/agreements/${draftId}`, body, { signal })
        : await api.post('/agreements', body, { signal })
      if (!alive.current || signal.aborted) return
      await checkpoint.clear()
      setDraftId(data.id)
      setSavedVersion(data.version)
      setDraft(normalizeAgreement(data.document))
      setDirty(false)
      setNotice('Draft saved to your account. A version is available for comparison.')
      await refreshList()
    })
  }
  async function remove() {
    if (!draftId || !(await psConfirmDialog('Delete this saved agreement draft?'))) return
    await run('delete', async signal => {
      if (!(await checkpoint.clear())) return
      await api.delete(`/agreements/${draftId}`, { signal })
      if (!alive.current || signal.aborted) return
      clearDraftLink()
      setDraftId(null)
      setSavedVersion(null)
      setDraft(null)
      setBrief({ ...EMPTY })
      setDirty(false)
      setBriefChanged(false)
      setBriefOpen(true)
      setSectionIndex(0)
      setNotice('Draft deleted.')
      await refreshList()
    })
  }
  function download() {
    const url = URL.createObjectURL(new Blob([textOf(draft)], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = (draft.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'agreement') + '.txt'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  function printDraft() {
    const win = window.open('', '_blank', 'width=850,height=900')
    if (!win) {
      setError('Allow pop-ups to print the draft, or download it as text.')
      return
    }
    win.opener = null
    win.document.write(
      '<!doctype html><html><head><title>Agreement draft</title><style>body{font:12pt Georgia,serif;line-height:1.6;margin:40px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}@page{margin:20mm}</style></head><body><pre id="draft"></pre></body></html>'
    )
    win.document.close()
    win.document.getElementById('draft').textContent = textOf(draft)
    win.focus()
    win.print()
  }
  function addSuggestion(index) {
    const item = draft.suggestions[index]
    if (!item.proposed_clause || draft.sections.length >= 30) return
    const clause = { heading: sectionTitle(item.title), body: item.proposed_clause }
    const sections = insertBeforeSignatures(draft.sections, clause, true)
    changeDraft({ ...draft, sections, suggestions: draft.suggestions.filter((_, i) => i !== index) })
    setSectionIndex(sections.indexOf(clause))
    setTab('edit')
    setNotice(
      draft.sections.some(isSignatureSection)
        ? 'Suggested clause added before signatures. Review it before saving.'
        : 'Suggested clause added. Review it before saving.'
    )
  }
  function field(label, key, maxLength, placeholder = '', type = 'text') {
    return (
      <div className="form-group">
        <label className="label" htmlFor={`agreement-${key}`}>
          {label}
        </label>
        <input
          className="input"
          id={`agreement-${key}`}
          type={type}
          value={brief[key]}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={e => changeBrief(key, e.target.value)}
        />
      </div>
    )
  }
  const savedLoading = saved === null && !listError
  const draftPending = busy === 'generate' || busy === 'load'
  const placeholders = draft
    ? (
        draft.sections
          .map(section => section.body)
          .join('\n')
          .match(/\[[^\]\n]+\]/g) || []
      ).length
    : 0

  const activeIndex = draft ? Math.min(sectionIndex, draft.sections.length - 1) : 0
  const section = draft?.sections[activeIndex]
  const missingCount = draft
    ? Math.max(draft.missing_details.length, placeholders) +
      (draft.quality?.issues?.filter(item => item.level !== 'info').length || 0)
    : 0
  function updateSection(key, value) {
    changeDraft({
      ...draft,
      sections: draft.sections.map((item, i) => (i === activeIndex ? { ...item, [key]: value } : item)),
    })
  }
  async function removeSection() {
    if (draft.sections.length <= 1 || !(await psConfirmDialog('Remove this section?'))) return
    changeDraft({ ...draft, sections: draft.sections.filter((_, i) => i !== activeIndex) })
    setSectionIndex(Math.max(0, activeIndex - 1))
  }
  function addSection() {
    if (draft.sections.length >= 30) return
    const clause = { heading: 'Additional terms', body: '[Add your terms here]' }
    const sections = insertBeforeSignatures(draft.sections, clause)
    changeDraft({ ...draft, sections })
    setSectionIndex(sections.indexOf(clause))
    setTab('edit')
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
    const selected = list?.querySelectorAll('.workspace-section-link')[activeIndex]
    if (!selected || list.clientHeight === 0) return
    const bounds = list.getBoundingClientRect(),
      item = selected.getBoundingClientRect()
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom
  }, [activeIndex, draft?.sections.length, tab])
  const tabs = [
    { id: 'edit', label: 'Edit draft' },
    { id: 'preview', label: 'Full preview' },
    { id: 'missing', label: 'Review checks', count: missingCount },
    { id: 'suggestions', label: 'Suggestions', count: draft?.suggestions.length || 0 },
  ]

  return (
    <div
      className={`page-container agreement-builder agreement-workspace${draft ? ' agreement-workspace--has-draft' : ''} animate-fade-in`}
    >
      {fromHistory && (
        <Link
          to="/results?type=drafts"
          className="back-link"
          onClick={async e => {
            if (!dirty || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
            e.preventDefault()
            if (await psConfirmDialog('Discard your unsaved changes and return to History?'))
              navigate('/results?type=drafts')
          }}
        >
          ← Back to History
        </Link>
      )}
      <PageIntro
        eyebrow="A starting point, made yours"
        title="Create an agreement"
        description={
          draft
            ? 'Review and refine your agreement, one section at a time.'
            : 'Describe what you need. We’ll help you shape the terms.'
        }
      >
        <PressButton className="btn btn--ghost" onClick={startNew} disabled={!!busy || !checkpoint.ready}>
          New agreement
        </PressButton>
      </PageIntro>
      <div className="agreement-library">
        <div className="agreement-library__row">
          <label htmlFor={savedLoading ? undefined : 'saved-agreements'}>Your saved drafts</label>
          {savedLoading ? (
            <>
              <SkeletonStatus>Loading saved drafts…</SkeletonStatus>
              <SkeletonBlock height="2.75em" />
            </>
          ) : (
            <select
              id="saved-agreements"
              className="input"
              value={draftId || ''}
              onChange={e => load(e.target.value)}
              disabled={!!busy || !checkpoint.ready}
            >
              <option value="">Choose a saved draft…</option>
              {saved?.map(item => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          )}
          <span className={dirty ? 'agreement-save-state agreement-save-state--dirty' : 'agreement-save-state'}>
            {dirty ? 'Recovery only · not in History' : draftId ? 'Saved' : 'New draft'}
          </span>
        </div>
        <div className="recovery-state agreement-library__recovery" role="status">
          <span>
            {!checkpoint.ready
              ? 'Checking draft recovery…'
              : checkpoint.status === 'saving'
                ? 'Saving recovery…'
                : checkpoint.message || 'Automatic recovery is ready. Saved recovery expires after 7 days.'}
          </span>
          {['local', 'conflict'].includes(checkpoint.status) && (
            <PressButton className="btn btn--ghost btn--sm" onClick={() => checkpoint.retry()}>
              Retry sync
            </PressButton>
          )}
          {checkpoint.status === 'conflict' && (
            <>
              <PressButton
                className="btn btn--ghost btn--sm"
                onClick={async () => {
                  if (
                    await psConfirmDialog(
                      'Replace account recovery with the copy currently open in this tab? The other tab may have newer edits.'
                    )
                  )
                    checkpoint.retry({ replace: true })
                }}
              >
                Keep this tab’s copy
              </PressButton>
              <PressButton
                className="btn btn--ghost btn--sm"
                onClick={async () => {
                  if (
                    await psConfirmDialog(
                      'Replace the editor with account recovery? Copy or download any local wording you want to keep first.'
                    )
                  )
                    checkpoint.loadRemote()
                }}
              >
                Load account copy
              </PressButton>
            </>
          )}
        </div>
      </div>
      {listError && (
        <p role="alert">
          {listError}{' '}
          <PressButton className="btn btn--ghost btn--sm" onClick={refreshList}>
            Retry
          </PressButton>
        </p>
      )}
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="agreement-notice workspace-notice" role="status">
          {notice}
        </p>
      )}
      {draft && (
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
            aria-label={briefOpen ? 'Close brief' : 'Edit brief'}
            aria-expanded={briefOpen}
            aria-controls="agreement-brief-form"
            disabled={!!busy}
            onClick={() => setBriefOpen(v => !v)}
          >
            {briefOpen ? (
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
      )}
      <div className={draft ? 'agreement-workflow agreement-workflow--draft' : 'agreement-workflow'}>
        {briefOpen && (
          <form id="agreement-brief-form" className="agreement-card agreement-brief" onSubmit={generate}>
            <div className="agreement-brief-heading">
              <h2>{draft ? 'Edit your brief' : 'Tell us what you need'}</h2>
              <p>Choose a type and describe the arrangement. Add extra details when you have them.</p>
            </div>
            <fieldset disabled={!!busy || !checkpoint.ready}>
              <div className="agreement-form-row">
                <div className="form-group">
                  <label className="label" htmlFor="agreement-type">
                    Agreement type
                  </label>
                  <select
                    className="input"
                    id="agreement-type"
                    value={brief.agreement_type}
                    onChange={e => changeBrief('agreement_type', e.target.value)}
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
                    onChange={e => changeBrief('language', e.target.value)}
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
                    onChange={e => changeBrief('custom_type', e.target.value)}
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
                  onChange={e => changeBrief('purpose', e.target.value)}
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
                          onChange={e => changeBrief('details', { ...brief.details, [key]: e.target.value })}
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
                  {field(
                    'Payment / financial terms (optional)',
                    'payment',
                    1500,
                    'Amount, currency, due date, deposit…'
                  )}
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
                      onChange={e => changeBrief('special_terms', e.target.value)}
                    />
                  </div>
                </div>
              </details>
              <p className="form-hint">
                Unknown details appear as [PLACEHOLDERS]. Review all generated wording before use.
              </p>
              <PressButton type="submit" className="btn btn--primary btn--full" disabled={!!busy}>
                {busy === 'generate'
                  ? 'Creating your draft…'
                  : draft
                    ? 'Regenerate draft'
                    : 'Generate draft & suggestions'}
              </PressButton>
            </fieldset>
          </form>
        )}
        <div ref={workspace} className="agreement-output">
          <TaskProgress
            failed={!!error}
            events={progress}
            busy={busy === 'generate'}
            onCancel={() => request.current?.abort()}
          />
          {draftPending ? (
            <LoadingSkeleton
              className="card"
              layout="document"
              label={busy === 'generate' ? 'Preparing your agreement…' : 'Opening saved draft…'}
            />
          ) : !draft ? (
            <div className="agreement-card agreement-empty">
              <span className="agreement-empty__icon" aria-hidden="true">
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                  <path d="M14 2v6h6M8 13h8M8 17h5" />
                </svg>
              </span>
              <h2>Your agreement starts here</h2>
              <p>
                You’ll get an editable draft, a checklist of details to complete and optional suggestions, all in one
                workspace.
              </p>
              <ol>
                <li>Describe the agreement</li>
                <li>Review one section at a time</li>
                <li>Save, download or send a copy</li>
              </ol>
            </div>
          ) : (
            <>
              <GlassPanel className="workspace-toolbar" style={{ padding: undefined }}>
                <div className="workspace-toolbar__meta">
                  <h2>Your draft</h2>
                  <span>{draft.sections.length} sections</span>
                </div>
                <div className="agreement-actions workspace-actions">
                  <PressButton className="btn btn--primary btn--sm" disabled={!!busy || briefChanged} onClick={save}>
                    {busy === 'save' ? 'Saving…' : 'Save draft'}
                  </PressButton>
                  <GlassAction className="btn btn--ghost btn--sm" size="sm" disabled={!!busy} onClick={download}>
                    Download .txt
                  </GlassAction>
                  <GlassAction className="btn btn--ghost btn--sm" size="sm" disabled={!!busy} onClick={printDraft}>
                    Print / PDF
                  </GlassAction>
                  <EmailButton
                    small
                    endpoint="/agreements/email"
                    body={normalizeAgreement(draft)}
                    description="the complete current draft, including all sections, edits, missing details and suggestions"
                    disabled={!!busy}
                  />
                  {draftId && (
                    <PressLink className="btn btn--ghost btn--sm" to={`/compare?draft=${draftId}`}>
                      Compare saved versions
                    </PressLink>
                  )}
                  {draftId && (
                    <PressButton className="btn btn--danger-ghost btn--sm" disabled={!!busy} onClick={remove}>
                      Delete draft
                    </PressButton>
                  )}
                </div>
              </GlassPanel>
              <SelectionRail className="workspace-tabs" role="group" aria-label="Draft views">
                {tabs.map(item => (
                  <PressButton
                    key={item.id}
                    type="button"
                    className={tab === item.id ? 'workspace-tab workspace-tab--active' : 'workspace-tab'}
                    aria-pressed={tab === item.id}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                    {item.count !== undefined && <span>{item.count}</span>}
                  </PressButton>
                ))}
              </SelectionRail>
              {briefChanged && (
                <p className="agreement-notice">
                  Your brief changed. Regenerate the draft before saving to apply those changes.{' '}
                  <PressButton className="workspace-text-link" onClick={() => setBriefOpen(true)}>
                    Edit brief
                  </PressButton>
                </p>
              )}
              {tab === 'edit' && (
                <div className="workspace-editor-layout">
                  <aside className="agreement-card workspace-outline">
                    <div className="workspace-outline__head">
                      <div>
                        <h3>Sections</h3>
                        <p className="workspace-reorder-hint">Drag to reorder</p>
                      </div>
                      <PressButton
                        type="button"
                        className="btn btn--ghost btn--sm"
                        disabled={!!busy || draft.sections.length >= 30}
                        onClick={addSection}
                        aria-label="Add section"
                      >
                        +
                      </PressButton>
                    </div>
                    <SelectionRail
                      ref={outline}
                      className="workspace-section-list"
                      dragAxis="none"
                      role="group"
                      aria-label="Agreement sections"
                    >
                      {draft.sections.map((item, i) => (
                        <PressButton
                          key={i}
                          type="button"
                          className={`workspace-section-link${activeIndex === i ? ' workspace-section-link--active' : ''}${dragIndex === i ? ' workspace-section-link--dragging' : ''}${dropIndex === i && dragIndex !== i ? ' workspace-section-link--drop' : ''}`}
                          draggable={!busy}
                          onDragStart={e => {
                            setDragIndex(i)
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('application/x-plainsight-section', String(i))
                          }}
                          onDragOver={e => {
                            if (dragIndex !== null && !busy) {
                              e.preventDefault()
                              e.dataTransfer.dropEffect = 'move'
                              setDropIndex(i)
                            }
                          }}
                          onDrop={e => {
                            e.preventDefault()
                            if (dragIndex !== null) moveSection(dragIndex, i)
                            setDragIndex(null)
                            setDropIndex(null)
                          }}
                          onDragEnd={() => {
                            setDragIndex(null)
                            setDropIndex(null)
                          }}
                          aria-pressed={activeIndex === i}
                          onClick={() => setSectionIndex(i)}
                        >
                          <span>{String(i + 1).padStart(2, '0')}</span>
                          <strong>{sectionTitle(item.heading, i) || 'Untitled section'}</strong>
                          <span className="workspace-drag-handle" aria-hidden="true" title="Drag to reorder">
                            ⠿
                          </span>
                          {/\[[^\]\n]+\]/.test(item.body) && (
                            <i aria-label="Contains placeholders" title="Contains placeholders" />
                          )}
                        </PressButton>
                      ))}
                    </SelectionRail>
                    <label className="label workspace-mobile-label" htmlFor="workspace-section-select">
                      Jump to section
                    </label>
                    <select
                      className="input workspace-section-select"
                      id="workspace-section-select"
                      value={activeIndex}
                      onChange={e => setSectionIndex(Number(e.target.value))}
                    >
                      {draft.sections.map((item, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {sectionTitle(item.heading, i) || 'Untitled section'}
                        </option>
                      ))}
                    </select>
                  </aside>
                  <fieldset className="agreement-card agreement-editor workspace-section-editor" disabled={!!busy}>
                    <div className="workspace-title-field">
                      <label className="label" htmlFor="draft-title">
                        Agreement title
                      </label>
                      <input
                        id="draft-title"
                        className="input"
                        maxLength={200}
                        value={draft.title}
                        onChange={e => changeDraft({ ...draft, title: e.target.value })}
                      />
                    </div>
                    {section && (
                      <div className="workspace-current-section">
                        <div className="agreement-section__head">
                          <label htmlFor={`section-${activeIndex}`}>
                            Section {activeIndex + 1} of {draft.sections.length}
                          </label>
                          <PressButton
                            type="button"
                            className="btn btn--danger-ghost btn--sm"
                            disabled={draft.sections.length <= 1}
                            onClick={removeSection}
                          >
                            Remove section
                          </PressButton>
                        </div>
                        <input
                          id={`section-${activeIndex}`}
                          aria-label={`Section ${activeIndex + 1} heading`}
                          className="input workspace-heading-input"
                          maxLength={150}
                          value={section.heading}
                          onChange={e => updateSection('heading', e.target.value)}
                        />
                        <div className="workspace-order-controls" role="group" aria-label="Reorder current section">
                          <label htmlFor="workspace-section-position">Position</label>
                          <select
                            id="workspace-section-position"
                            className="input"
                            value={activeIndex}
                            onChange={e => moveSection(activeIndex, Number(e.target.value))}
                          >
                            {draft.sections.map((_, i) => (
                              <option key={i} value={i}>
                                {i + 1} of {draft.sections.length}
                              </option>
                            ))}
                          </select>
                          <PressButton
                            type="button"
                            className="btn btn--ghost btn--sm"
                            disabled={activeIndex === 0}
                            onClick={() => moveSection(activeIndex, activeIndex - 1)}
                            aria-label="Move section up"
                            title="Move section up"
                          >
                            ↑
                          </PressButton>
                          <PressButton
                            type="button"
                            className="btn btn--ghost btn--sm"
                            disabled={activeIndex === draft.sections.length - 1}
                            onClick={() => moveSection(activeIndex, activeIndex + 1)}
                            aria-label="Move section down"
                            title="Move section down"
                          >
                            ↓
                          </PressButton>
                        </div>
                        <label className="label workspace-body-label" htmlFor="workspace-section-body">
                          Section wording
                        </label>
                        <textarea
                          id="workspace-section-body"
                          aria-label={`Section ${activeIndex + 1} text`}
                          className="input"
                          rows={8}
                          maxLength={5000}
                          value={section.body}
                          onChange={e => updateSection('body', e.target.value)}
                        />
                        <div className="workspace-section-footer">
                          <PressButton
                            type="button"
                            className="btn btn--ghost btn--sm"
                            disabled={activeIndex === 0}
                            onClick={() => setSectionIndex(i => Math.max(0, i - 1))}
                          >
                            ← Previous
                          </PressButton>
                          <span>
                            {activeIndex + 1} / {draft.sections.length}
                          </span>
                          <PressButton
                            type="button"
                            className="btn btn--ghost btn--sm"
                            disabled={activeIndex >= draft.sections.length - 1}
                            onClick={() => setSectionIndex(i => Math.min(draft.sections.length - 1, i + 1))}
                          >
                            Next →
                          </PressButton>
                        </div>
                      </div>
                    )}
                  </fieldset>
                </div>
              )}
              {tab === 'preview' && (
                <article
                  className="agreement-card agreement-preview workspace-pane"
                  ref={preview}
                  tabIndex={0}
                  aria-label="Full agreement preview"
                >
                  <span className="agreement-eyebrow">DRAFT · FOR REVIEW</span>
                  <h2>{draft.title}</h2>
                  {draft.sections.map((item, i) => (
                    <section key={i}>
                      <h3>
                        {i + 1}. {sectionTitle(item.heading, i)}
                      </h3>
                      <p>{item.body}</p>
                    </section>
                  ))}
                </article>
              )}
              {tab === 'missing' && (
                <section className="agreement-card workspace-pane" tabIndex={0} aria-label="Details to complete">
                  <h2>Review checks and details to complete</h2>
                  <div className="quality-actions">
                    <PressButton className="btn btn--ghost btn--sm" disabled={!!busy} onClick={() => checkDraft(false)}>
                      Check current edits
                    </PressButton>
                    <PressButton
                      className="btn btn--primary btn--sm"
                      disabled={!!busy}
                      onClick={() => checkDraft(true)}
                    >
                      Full AI recheck
                    </PressButton>
                  </div>
                  {draft.quality && (
                    <>
                      <p className="form-hint">
                        {draft.quality.ai_review === 'completed'
                          ? 'Includes an AI consistency review of this version. Review the checks below before use.'
                          : draft.quality.ai_review === 'stale'
                            ? 'The draft changed after its last review. Recheck the current wording.'
                            : 'Local consistency checks completed. Use Full AI recheck for contextual review.'}
                      </p>
                      <ul className="quality-issues">
                        {draft.quality.issues.map((issue, i) => (
                          <li key={i} className={`quality-issue quality-issue--${issue.level}`}>
                            <strong>
                              {issue.level === 'error'
                                ? 'Needs correction · '
                                : issue.level === 'info'
                                  ? 'Confirm · '
                                  : 'Review · '}
                              {issue.title}
                            </strong>
                            <p>{issue.detail}</p>
                            {issue.quote && <blockquote>{issue.quote}</blockquote>}
                            {issue.section != null && (
                              <PressButton
                                className="workspace-text-link"
                                onClick={() => {
                                  setSectionIndex(issue.section)
                                  setTab('edit')
                                }}
                              >
                                Open section {issue.section + 1} →
                              </PressButton>
                            )}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <p className="workspace-panel-intro">
                    {missingCount
                      ? 'Resolve these details and review any [PLACEHOLDERS] before using the agreement.'
                      : 'No missing details were listed. Review the wording and confirm that all terms are complete.'}
                  </p>
                  {draft.missing_details.length > 0 && (
                    <ul className="workspace-checklist">
                      {draft.missing_details.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  )}
                  {draft.sections.map((item, i) =>
                    /\[[^\]\n]+\]/.test(item.body) ? (
                      <PressButton
                        key={i}
                        type="button"
                        className="workspace-detail-link"
                        onClick={() => {
                          setSectionIndex(i)
                          setTab('edit')
                        }}
                      >
                        Review section {i + 1}: {sectionTitle(item.heading, i) || 'Untitled section'} →
                      </PressButton>
                    ) : null
                  )}
                  <p className="form-hint">
                    Missing-detail notes come from the last generation. Placeholder links reflect the current wording;
                    recheck after editing.
                  </p>
                </section>
              )}
              {tab === 'suggestions' && (
                <section
                  className="agreement-card agreement-suggestions workspace-pane"
                  tabIndex={0}
                  aria-label="Agreement suggestions"
                >
                  <h2>Suggestions to consider</h2>
                  <p className="workspace-panel-intro">
                    Optional improvements. Review the wording before adding a clause.
                  </p>
                  {!draft.suggestions.length && (
                    <p className="workspace-panel-intro">
                      No suggestions are pending. You can add your own section from Edit draft.
                    </p>
                  )}
                  {draft.suggestions.map((item, index) => (
                    <div className="agreement-suggestion" key={index}>
                      <h3>{item.title}</h3>
                      <p>{item.reason}</p>
                      {item.proposed_clause && (
                        <>
                          <blockquote>{item.proposed_clause}</blockquote>
                          <PressButton
                            className="btn btn--ghost btn--sm"
                            disabled={!!busy || draft.sections.length >= 30}
                            onClick={() => addSuggestion(index)}
                          >
                            Add clause to draft
                          </PressButton>
                        </>
                      )}
                    </div>
                  ))}
                </section>
              )}
              <p className="agreement-review-note workspace-review-note">
                AI-generated draft for review. Complete placeholders and obtain appropriate advice before signing.
                Saving and exporting include every section.
              </p>
            </>
          )}
        </div>
      </div>
      {draftId && versions.length > 0 && (
        <details className="card draft-versions">
          <summary>
            {versions.length} saved version{versions.length === 1 ? '' : 's'}
          </summary>
          <p>Every saved change keeps a snapshot. Compare versions to inspect earlier wording.</p>
          <PressLink className="btn btn--ghost btn--sm" to={`/compare?draft=${draftId}`}>
            Compare saved versions
          </PressLink>
          <ol>
            {versions.map((version, i) => (
              <li key={version.id}>
                Version {versions.length - i} · {new Date(version.created_at).toLocaleString()}
              </li>
            ))}
          </ol>
        </details>
      )}
      <p className="agreement-footnote">
        Recovery saves unfinished work automatically when connected and keeps a backup in this browser tab. Use Save
        draft to keep a version in History. Download and print include every section and a separate set of review notes.
      </p>
    </div>
  )
}
