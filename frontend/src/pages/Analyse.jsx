import PressButton from '../components/PressButton'
import PageIntro from '../components/PageIntro'
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { getErrorMessage } from '../services/api'
import { streamRequest, requestId } from '../services/progress'
import { directDocumentUploads, uploadDocumentToStorage } from '../services/documentUploads'
import TaskProgress from '../components/TaskProgress'
import SelectionRail from '../components/SelectionRail'
import DocumentMeter from '../components/DocumentMeter'
import AiStatus from './analyse/AiStatus'
import FileDropzone from './analyse/FileDropzone'
import './Analyse.css'
import Icon from '../components/Icon'

export default function Analyse() {
  const navigate = useNavigate()
  const [mode, setMode] = useState('upload')
  const [file, setFile] = useState(null)
  const [paste, setPaste] = useState('')
  const [loading, setLoading] = useState(false)
  const [aiStatus, setAiStatus] = useState('checking')
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState([])
  const [finished, setFinished] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const pageRef = useRef(null)
  const controller = useRef(null),
    submission = useRef(requestId())
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    submission.current = requestId()
  }, [mode, file, paste])

  // AI status matches analysis v2
  useEffect(() => {
    let active = true
    let checking = false
    const controller = new AbortController()
    async function checkStatus() {
      if (checking || document.visibilityState === 'hidden') return
      checking = true
      try {
        const { data } = await api.get('/ai/status', { signal: controller.signal, timeout: 25000 })
        const next =
          data.ai_status === 'online'
            ? 'configured'
            : ['unconfigured', 'unavailable', 'unknown'].includes(data.ai_status)
              ? data.ai_status
              : 'unknown'
        if (active) setAiStatus(next)
      } catch (error) {
        if (active)
          setAiStatus(error.response || ['ECONNABORTED', 'ETIMEDOUT'].includes(error.code) ? 'unknown' : 'offline')
      } finally {
        checking = false
      }
    }
    checkStatus()
    const timer = setInterval(checkStatus, 30000)
    window.addEventListener('focus', checkStatus)
    document.addEventListener('visibilitychange', checkStatus)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', checkStatus)
      document.removeEventListener('visibilitychange', checkStatus)
      controller.abort()
    }
  }, [])

  // Once a review starts, bring the progress panel into view so the user can follow it.
  useEffect(() => {
    if (!loading) return
    const frame = requestAnimationFrame(() => {
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      pageRef.current?.querySelector('.ps-task-progress')?.scrollIntoView({ behavior: motion, block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [loading])

  const ready =
    !['offline', 'unconfigured'].includes(aiStatus) && (mode === 'upload' ? !!file : paste.trim().length >= 50)

  const chooseFile = f => {
    if (loading) return
    setError('')
    if (!f) return
    if (!/\.(pdf|docx|txt)$/i.test(f.name)) {
      setFile(null)
      return setError('Choose a PDF, DOCX or TXT file.')
    }
    if (f.size > 10 * 1024 * 1024) {
      setFile(null)
      return setError('Document must be 10 MB or smaller.')
    }
    if (!f.size) {
      setFile(null)
      return setError('The selected file is empty.')
    }
    setFile(f)
  }

  const submit = async e => {
    e.preventDefault()
    if (!ready || loading) return
    setLoading(true)
    setFinished(false)
    setError('')
    controller.current = new AbortController()
    setProgress([
      {
        stage: 'upload',
        message: mode === 'upload' ? 'Sending your document to the server' : 'Sending your text to the server',
      },
    ])
    try {
      let body, path
      if (mode === 'upload') {
        if (directDocumentUploads) {
          body = {
            ticket: await uploadDocumentToStorage(file, controller.current.signal),
            request_id: submission.current,
          }
          path = '/analyse/stored-upload/stream'
        } else {
          body = new FormData()
          body.append('file', file)
          body.append('request_id', submission.current)
          path = '/analyse/upload/stream'
        }
      } else {
        const text = paste.trim()
        body = { text, file_name: 'Pasted Text', file_size: new Blob([text]).size, request_id: submission.current }
        path = '/analyse/stream'
      }
      const result = await streamRequest(path, body, {
        signal: controller.current.signal,
        onStage: event => setProgress(previous => [...previous, event]),
      })
      // End on a win: show "Your report is ready" for a moment, then open it.
      setLoading(false)
      setFinished(true)
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      await new Promise(resolve => setTimeout(resolve, reduce ? 300 : 1200))
      if (mounted.current) navigate(`/results/${result.id}`)
    } catch (err) {
      setError(
        err.name === 'AbortError'
          ? 'Request cancelled. Your input is preserved.'
          : getErrorMessage(err, err.message || 'Analysis failed. Please retry.')
      )
    } finally {
      setLoading(false)
    }
  }

  const handleDrop = e => {
    e.preventDefault()
    setDragOver(false)
    chooseFile(e.dataTransfer.files[0])
  }

  return (
    <div className="page-container" ref={pageRef}>
      <div className="analyse-intro">
        <PageIntro
          eyebrow="A closer look"
          title="Analyse a document"
          description="Bring your agreement. Get a clearer view of the terms, obligations and potential risks."
        >
          <PressButton type="button" className="btn btn--ghost" disabled={loading} onClick={() => navigate('/editor')}>
            Improve &amp; edit document
          </PressButton>
        </PageIntro>
        <AiStatus aiStatus={aiStatus} />
      </div>

      <div className="card animate-fade-in">
        <div className="ps-workflow" aria-label="Review workflow">
          <span>
            <b>01</b> Add your document
          </span>
          <span>
            <b>02</b> Review the findings
          </span>
          <span>
            <b>03</b> Refine your wording
          </span>
        </div>
        <SelectionRail className="tabs" role="group" aria-label="Document input">
          <PressButton
            aria-pressed={mode === 'upload'}
            className={`tab ${mode === 'upload' ? 'tab--active' : ''}`}
            disabled={loading}
            onClick={() => setMode('upload')}
            type="button"
          >
            <Icon name="upload" size={14} />
            Upload file
          </PressButton>
          <PressButton
            aria-pressed={mode === 'paste'}
            className={`tab ${mode === 'paste' ? 'tab--active' : ''}`}
            disabled={loading}
            onClick={() => setMode('paste')}
            type="button"
          >
            <Icon name="pencil" size={14} />
            Paste text
          </PressButton>
        </SelectionRail>

        <form onSubmit={submit}>
          {mode === 'upload' && (
            <FileDropzone
              file={file}
              dragOver={dragOver}
              loading={loading}
              onDragChange={setDragOver}
              onDrop={handleDrop}
              onChoose={chooseFile}
              onRemove={() => setFile(null)}
            />
          )}

          {mode === 'paste' && (
            <div className="analyse-paste">
              <textarea
                className="textarea"
                aria-label="Contract text"
                disabled={loading}
                value={paste}
                onChange={e => setPaste(e.target.value)}
                placeholder="Paste your contract text here…"
                rows="12"
                maxLength="100000"
              />
              <DocumentMeter value={paste.length} />
            </div>
          )}

          {error && (
            <div role="alert" className="alert alert--error analyse-error">
              {error}
            </div>
          )}

          <div className="analyse-footer">
            <PressButton type="submit" className="btn btn--primary btn--lg" disabled={!ready || loading}>
              {loading ? (
                <>
                  <span className="spinner"></span> Analysing…
                </>
              ) : (
                <>
                  <Icon name="search" size={16} />
                  {error ? 'Retry analysis' : 'Analyse document'}
                </>
              )}
            </PressButton>
          </div>
          <TaskProgress
            ready={finished}
            readyLabel="Your report is ready"
            failed={!!error}
            events={progress}
            busy={loading}
            onCancel={() => controller.current?.abort()}
          />
          <p className="form-hint">
            Scanned PDFs are read locally using OCR: up to 12 scanned pages per request. Clear, upright scans work best.
            Review extracted text before relying on findings.
          </p>
        </form>
      </div>
    </div>
  )
}
