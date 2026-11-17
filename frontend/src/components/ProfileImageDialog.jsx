import { useEffect, useId, useRef, useState } from 'react'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'
import { useAuth } from '../AuthContext'
import api, { assetUrl, getErrorMessage } from '../services/api'
import { directDocumentUploads, uploadToTemporaryStorage } from '../services/documentUploads'
import './SiteDialogs.css'
import './ProfileImageDialog.css'

const MIN_ZOOM = 100
const MAX_ZOOM = 300
const ARROW_PAN = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }

function minimumScale(editor) {
  const { width, height } = editor.getContainerData()
  const { naturalWidth, naturalHeight } = editor.getCanvasData()
  return Math.max(width / naturalWidth, height / naturalHeight)
}

function zoomAtFrameCenter(editor, percent) {
  const { width, height } = editor.getContainerData()
  editor.zoomTo(minimumScale(editor) * percent / 100, { x: width / 2, y: height / 2 })
}

export default function ProfileImageDialog({ kind, onClose, onSaved }) {
  const { user, refreshUser } = useAuth()
  const avatar = kind === 'avatar', label = avatar ? 'profile picture' : 'cover photo', maxMB = avatar ? 2 : 5
  const dialog = useRef(null), fileInput = useRef(null), cropper = useRef(null)
  const objectUrl = useRef(null), pending = useRef(false), alive = useRef(true)
  const [selection, setSelection] = useState(null), [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [committed, setCommitted] = useState('')
  const [zoom, setZoom] = useState(MIN_ZOOM)
  const id = useId()
  const current = user?.[kind] ? assetUrl(user[kind]) : null
  const animated = selection?.file.type === 'image/gif'
  const source = selection?.url || current
  const cropping = !!selection && !animated
  const cropDisabled = busy || !ready || !!committed

  useEffect(() => {
    alive.current = true
    const modal = dialog.current
    const active = document.activeElement, overflow = document.body.style.overflow
    modal.showModal(); document.body.style.overflow = 'hidden'
    return () => {
      alive.current = false; cropper.current?.destroy()
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
      modal.close(); document.body.style.overflow = overflow
      if (active?.isConnected) active.focus()
    }
  }, [])

  useEffect(() => {
    if (!ready || !cropper.current) return
    if (busy || committed) cropper.current.disable()
    else cropper.current.enable()
  }, [busy, committed, ready])

  const close = () => {
    if (pending.current) return
    if (committed) onSaved(`${avatar ? 'Profile picture' : 'Cover photo'} ${committed}. Reload the page to refresh your profile.`)
    onClose()
  }
  const choose = event => {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file || pending.current || committed) return
    setError('')
    if (!['image/jpeg','image/png','image/gif','image/webp'].includes(file.type)) { setError('Choose a JPG, PNG, GIF or WebP image.'); return }
    if (!file.size || file.size > maxMB * 1024 * 1024) { setError(`Choose a non-empty image no larger than ${maxMB} MB.`); return }
    cropper.current?.destroy(); cropper.current = null
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    const url = URL.createObjectURL(file); objectUrl.current = url
    setReady(false); setZoom(MIN_ZOOM); setSelection({ file, url })
  }
  const imageLoaded = event => {
    if (!selection || event.currentTarget.getAttribute('src') !== objectUrl.current) return
    if (animated) { setReady(true); return }
    cropper.current?.destroy()
    cropper.current = new Cropper(event.currentTarget, {
      aspectRatio: avatar ? 1 : 3,
      viewMode: 3,
      dragMode: 'move',
      autoCropArea: 1,
      cropBoxMovable: false,
      cropBoxResizable: false,
      toggleDragModeOnDblclick: false,
      minContainerWidth: 0,
      minContainerHeight: 0,
      wheelZoomRatio: .035,
      background: false,
      center: false,
      ready() { if (alive.current) setReady(true) },
      crop() {
        const editor = cropper.current
        if (!editor || !alive.current) return
        const { width, naturalWidth } = editor.getCanvasData()
        const percent = Math.round(width / naturalWidth / minimumScale(editor) * 100)
        if (Number.isFinite(percent)) setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, percent)))
      },
      zoom(event) {
        const editor = cropper.current
        const maxScale = editor && minimumScale(editor) * MAX_ZOOM / 100
        if (maxScale && event.detail.ratio > maxScale + 1e-6) event.preventDefault()
      },
    })
  }
  const changeZoom = event => {
    const editor = cropper.current
    if (!editor || cropDisabled) return
    zoomAtFrameCenter(editor, Number(event.target.value))
  }
  const rotate = degrees => {
    const editor = cropper.current
    if (!editor || cropDisabled) return
    editor.rotate(degrees)
    zoomAtFrameCenter(editor, zoom)
    const frame = editor.getContainerData()
    const image = editor.getCanvasData()
    editor.moveTo((frame.width - image.width) / 2, (frame.height - image.height) / 2)
  }
  const panWithKeys = event => {
    const offset = ARROW_PAN[event.key]
    if (!offset || cropDisabled) return
    event.preventDefault()
    cropper.current?.move(...offset)
  }
  const refresh = async operation => {
    try {
      await refreshUser()
      if (alive.current) {
        onSaved(`${avatar ? 'Profile picture' : 'Cover photo'} ${operation}.`)
        onClose()
      }
    } catch {
      if (alive.current) setError(`Your image was ${operation}, but the profile could not refresh. Select Refresh profile to try again.`)
    }
  }
  const save = async () => {
    if (pending.current || !selection || !ready || committed) return
    pending.current = true; setBusy(true); setError('')
    try {
      let file = selection.file
      if (!animated) {
        const canvas = cropper.current?.getCroppedCanvas({ width: avatar ? 300 : 1200, height: avatar ? 300 : 400, fillColor: '#fff' })
        if (!canvas) throw new Error('Wait for the image preview to load.')
        file = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not prepare this image. Choose another file.')), 'image/jpeg', .9))
      }
      if (file.size > maxMB * 1024 * 1024) throw new Error(`The saved image must be ${maxMB} MB or smaller.`)
      const filename = animated ? `${kind}.gif` : `${kind}.jpg`
      if (directDocumentUploads && !avatar) {
        const ticket = await uploadToTemporaryStorage(file, { filename, purpose: 'cover' })
        await api.post('/users/cover/stored-upload', { ticket })
      } else {
        const body = new FormData(); body.append('file', file, filename)
        await api.post(`/users/${kind}`, body)
      }
      if (alive.current) { setCommitted('saved'); await refresh('saved') }
    } catch (err) { if (alive.current) setError(getErrorMessage(err, err.message || 'Could not save the image.')) }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  const remove = async () => {
    if (pending.current || !current || committed) return
    pending.current = true; setBusy(true); setError('')
    try {
      await api.delete(`/users/${kind}`)
      if (alive.current) { setCommitted('deleted'); await refresh('deleted') }
    } catch (err) { if (alive.current) setError(getErrorMessage(err, `Could not delete the ${label}.`)) }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <dialog ref={dialog} className="site-dialog profile-image-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
    onCancel={event => { event.preventDefault(); close() }}>
    <header className="profile-image-dialog__header">
      <h2 id={`${id}-title`}>Edit {label}</h2>
      <button type="button" className="btn btn--ghost profile-image-dialog__close" aria-label={`Close ${label} editor`} disabled={busy} onClick={close}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    </header>
    <p id={`${id}-description`}>Choose an image, adjust the crop and save it.</p>
    <div className={`profile-image-dialog__canvas${cropping ? ' is-cropping' : ''}${avatar ? ' is-avatar' : ' is-cover'}`}>
      {cropping ? <div className="profile-image-dialog__editor" role="group"
        aria-label={`Crop ${label}`} aria-describedby={`${id}-crop-help`} tabIndex={cropDisabled ? -1 : 0} onKeyDown={panWithKeys}>
        <img key={source} src={source} alt={`New ${label} preview`} onLoad={imageLoaded}
          onError={() => { setReady(false); setError('Could not read this image. Choose another file.') }} />
      </div> : source ? <img key={source} src={source} alt={selection ? `New ${label} preview` : `Current ${label}`}
        onLoad={imageLoaded} onError={() => { setReady(false); setError('Could not read this image. Choose another file.') }} />
        : <div className="profile-image-dialog__empty">{avatar ? <span>{user?.name?.substring(0,2).toUpperCase()}</span> : <span>No cover photo yet</span>}</div>}
    </div>
    {selection && <p className="profile-image-dialog__file">{selection.file.name}</p>}
    {cropping && <div className="profile-image-dialog__crop">
      <p id={`${id}-crop-help`} className="form-hint">Drag or use the arrow keys to position the image. Pinch, scroll or use the slider to zoom.</p>
      <div className="profile-image-dialog__crop-actions">
        <label htmlFor={`${id}-zoom`}>Zoom</label>
        <input id={`${id}-zoom`} type="range" min={MIN_ZOOM} max={MAX_ZOOM} value={zoom} disabled={cropDisabled} onChange={changeZoom} />
        <span className="profile-image-dialog__zoom-value" aria-hidden="true">{zoom}%</span>
      </div>
      <div className="profile-image-dialog__crop-buttons">
        <button className="btn btn--ghost btn--sm" type="button" disabled={cropDisabled} onClick={() => rotate(-90)}>Rotate left</button>
        <button className="btn btn--ghost btn--sm" type="button" disabled={cropDisabled} onClick={() => rotate(90)}>Rotate right</button>
        <button className="btn btn--ghost btn--sm" type="button" disabled={cropDisabled} onClick={() => cropper.current?.reset()}>Reset crop</button>
      </div>
    </div>}
    {animated && <p className="form-hint">GIF animation is preserved. Animated images are saved without cropping.</p>}
    {error && <p className="alert alert--error" role="alert">{error}</p>}
    <p className="form-hint">JPG, PNG, GIF or WebP · Max {maxMB} MB{!avatar && ' · Recommended 1200 × 400px'}</p>
    <input ref={fileInput} className="ps-sr-only" id={`${id}-file`} type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label={`Choose ${label}`} disabled={busy || committed} onChange={choose} />
    <div className="profile-image-dialog__actions">
      {!committed && <div className="profile-image-dialog__file-actions">
        <button type="button" className="btn btn--ghost" autoFocus disabled={busy} onClick={() => fileInput.current.click()}>Choose image</button>
        <button type="button" className="btn btn--danger-ghost" disabled={busy || !current} onClick={remove}>Delete image</button>
      </div>}
      <div className="profile-image-dialog__commit-actions">
        {committed ? <button type="button" className="btn btn--primary" disabled={busy} onClick={async () => {
          if (pending.current) return
          pending.current = true; setBusy(true); setError('')
          try { await refresh(committed) } finally { pending.current = false; if (alive.current) setBusy(false) }
        }}>Refresh profile</button> : <button type="button" className="btn btn--primary" disabled={busy || !selection || !ready} onClick={save}>Save image</button>}
      </div>
    </div>
    <span className="ps-sr-only" role="status">{busy ? 'Updating your picture…' : committed ? `Your image was ${committed}.` : ''}</span>
  </dialog>
}
