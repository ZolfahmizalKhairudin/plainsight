import PressButton from '../components/PressButton'
import LoadingSkeleton from '../components/LoadingSkeleton'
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
import { confirmDialog as psConfirmDialog } from '../services/dialogs'
import { useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../services/api'
import { EMPTY } from './create-agreement/briefOptions'
import { textOf, printDraft as openPrintWindow } from './create-agreement/draftText'
import SavedDrafts from './create-agreement/SavedDrafts'
import BriefSummary from './create-agreement/BriefSummary'
import BriefForm from './create-agreement/BriefForm'
import DraftToolbar from './create-agreement/DraftToolbar'
import SectionEditor from './create-agreement/SectionEditor'
import {
  DraftPreview,
  DraftVersions,
  EmptyWorkspace,
  ReviewChecks,
  SuggestionsPanel,
} from './create-agreement/DraftPanels'
import './CreateAgreement.css'
import './AgreementWorkspace.css'
import { notify } from '../services/notify'
import { reviewChecklist } from './create-agreement/reviewChecklist'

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
  const [listError, setListError] = useState('')
  const request = useRef(null)
  const alive = useRef(true)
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
  // Once drafting starts, bring the progress panel into view so the user can follow it.
  useEffect(() => {
    if (busy !== 'generate') return
    const frame = requestAnimationFrame(() => {
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      workspace.current?.querySelector('.ps-task-progress')?.scrollIntoView({ behavior: motion, block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [busy])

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
      notify('Draft saved to your account. A version is available for comparison.')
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
      notify('Draft deleted.')
      await refreshList()
    })
  }
  // The server builds the Word file from the same text as print and e-mail.
  function download() {
    return run('download', async signal => {
      const title = draft.title.replace(/\s+/g, ' ').trim().slice(0, 200) || 'Agreement'
      const { data } = await api.post(
        '/document-editor/export',
        { title, text: textOf(draft), format: 'docx' },
        { signal, responseType: 'blob' }
      )
      const url = URL.createObjectURL(data)
      const link = document.createElement('a')
      link.href = url
      link.download = (title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'agreement') + '.docx'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    })
  }
  function printDraft() {
    if (!openPrintWindow(draft)) setError('Allow pop-ups to print the draft, or download it as a Word file.')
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
  const savedLoading = saved === null && !listError
  const draftPending = busy === 'generate' || busy === 'load'
  const activeIndex = draft ? Math.min(sectionIndex, draft.sections.length - 1) : 0
  const missingCount = draft ? reviewChecklist(draft).open : 0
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
  const tabs = [
    { id: 'edit', label: 'Edit draft' },
    { id: 'preview', label: 'Full preview' },
    { id: 'missing', label: 'Review checks', count: missingCount },
    { id: 'suggestions', label: 'Suggestions', count: draft?.suggestions.length || 0 },
  ]

  function openSection(index) {
    setSectionIndex(index)
    setTab('edit')
  }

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
          ‹ Back to History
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
      <SavedDrafts
        saved={saved}
        loading={savedLoading}
        draftId={draftId}
        dirty={dirty}
        busy={busy}
        checkpoint={checkpoint}
        onOpen={id => load(id)}
      />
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
      {draft && <BriefSummary brief={brief} open={briefOpen} busy={busy} onToggle={() => setBriefOpen(v => !v)} />}
      <div className={draft ? 'agreement-workflow agreement-workflow--draft' : 'agreement-workflow'}>
        {briefOpen && (
          <BriefForm
            brief={brief}
            hasDraft={!!draft}
            busy={busy}
            locked={!checkpoint.ready}
            onChange={changeBrief}
            onSubmit={generate}
          />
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
            <EmptyWorkspace />
          ) : (
            <>
              <DraftToolbar
                draft={draft}
                draftId={draftId}
                busy={busy}
                briefChanged={briefChanged}
                onSave={save}
                onDownload={download}
                onPrint={printDraft}
                onDelete={remove}
              />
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
                <SectionEditor
                  draft={draft}
                  activeIndex={activeIndex}
                  busy={busy}
                  onSelect={setSectionIndex}
                  onAdd={addSection}
                  onMove={moveSection}
                  onRemove={removeSection}
                  onTitleChange={title => changeDraft({ ...draft, title })}
                  onSectionChange={updateSection}
                />
              )}
              {tab === 'preview' && <DraftPreview draft={draft} />}
              {tab === 'missing' && (
                <ReviewChecks
                  draft={draft}
                  busy={busy}
                  onCheck={checkDraft}
                  onOpenSection={openSection}
                />
              )}
              {tab === 'suggestions' && <SuggestionsPanel draft={draft} busy={busy} onAdd={addSuggestion} />}
              <p className="agreement-review-note workspace-review-note">
                AI-generated draft for review. Complete placeholders and obtain appropriate advice before signing.
                Saving and exporting include every section.
              </p>
            </>
          )}
        </div>
      </div>
      {draftId && versions.length > 0 && <DraftVersions draftId={draftId} versions={versions} />}
      <p className="agreement-footnote">
        Recovery saves unfinished work automatically when connected and keeps a backup in this browser tab. Use Save
        draft to keep a version in History. Download and print include every section and a separate set of review notes.
      </p>
    </div>
  )
}
