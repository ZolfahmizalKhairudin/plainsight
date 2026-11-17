import { useEffect, useId, useRef, useState } from 'react'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'
import { useAuth } from '../AuthContext'
import api, { assetUrl, getErrorMessage } from '../services/api'
import { directDocumentUploads, uploadToTemporaryStorage } from '../services/documentUploads'
import './SiteDialogs.css'
import './ProfileImageDialog.css'

export default function ProfileImageDialog({ kind, onClose, onSaved }) {
  const { user, refreshUser } = useAuth()
  const avatar = kind === 'avatar', label = avatar ? 'profile picture' : 'cover photo', maxMB = avatar ? 2 : 5
  const dialog = useRef(null), fileInput = useRef(null), cropper = useRef(null)
  const objectUrl = useRef(null), pending = useRef(false), alive = useRef(true)
  const [selection, setSelection] = useState(null), [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [committed, setCommitted] = useState(false)
  const id = useId()
  const current = user?.[kind] ? assetUrl(user[kind]) : null
  const animated = selection?.file.type === 'image/gif'
  const source = selection?.url || current

  useEffect(() => {
    alive.current = true
    const active = document.activeElement, overflow = document.body.style.overflow
    dialog.current.showModal(); document.body.style.overflow = 'hidden'
    return () => {
      alive.current = false; cropper.current?.destroy()
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
      dialog.current?.close(); document.body.style.overflow = overflow
      if (active?.isConnected) active.focus()
    }
  }, [])

  const close = () => {
    if (pending.current) return
    if (committed) onSaved(`${avatar ? 'Profile picture' : 'Cover photo'} saved. Reload the page if it has not refreshed.`)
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
    setReady(false); setSelection({ file, url })
  }
  const imageLoaded = event => {
    if (!selection) return
    if (animated) { setReady(true); return }
    cropper.current?.destroy()
    cropper.current = new Cropper(event.currentTarget, {
      aspectRatio: avatar ? 1 : 3, viewMode: 1, autoCropArea: .9, background: false,
      ready() { if (alive.current) setReady(true) },
    })
  }
  const refresh = async () => {
    try {
      await refreshUser()
      if (alive.current) { onSaved(`${avatar ? 'Profile picture' : 'Cover photo'} updated.`); onClose() }
    } catch {
      if (alive.current) setError('Your picture was saved, but the profile could not refresh. Try Refresh profile below; you do not need to upload again.')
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
      if (alive.current) { setCommitted(true); await refresh() }
    } catch (err) { if (alive.current) setError(getErrorMessage(err, err.message || 'Could not save the image.')) }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  const remove = async () => {
    if (pending.current || !avatar || !current || committed) return
    pending.current = true; setBusy(true); setError('')
    try {
      await api.delete('/users/avatar')
      if (alive.current) { setCommitted(true); await refresh() }
    } catch (err) { if (alive.current) setError(getErrorMessage(err, 'Could not remove the profile picture.')) }
    finally { pending.current = false; if (alive.current) setBusy(false) }
  }
  return <dialog ref={dialog} className="site-dialog profile-image-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
    onCancel={event => { event.preventDefault(); close() }}>
    <header className="profile-image-dialog__header"><h2 id={`${id}-title`}>Edit {label}</h2><button type="button" className="btn btn--ghost btn--sm" aria-label="Close picture editor" disabled={busy} onClick={close}>Close</button></header>
    <p id={`${id}-description`}>Choose an image, adjust its crop and save when you’re ready.</p>
    <div className={`profile-image-dialog__canvas${selection && !animated ? ' is-cropping' : ''}${avatar ? ' is-avatar' : ' is-cover'}`}>
      {source ? <img key={source} src={source} alt={selection ? `New ${label} preview` : `Current ${label}`} onLoad={imageLoaded} onError={() => { setReady(false); setError('Could not read this image. Choose another JPG, PNG, GIF or WebP file.') }} />
        : <div className="profile-image-dialog__empty">{avatar ? <span>{user?.name?.substring(0,2).toUpperCase()}</span> : <span>No cover photo yet</span>}</div>}
    </div>
    {selection && <p className="profile-image-dialog__file">{selection.file.name}</p>}
    {selection && !animated && <div className="profile-image-dialog__crop-actions"><span>Drag to position. Use the corners to crop.</span><button className="btn btn--ghost btn--sm" type="button" disabled={busy || !ready || committed} onClick={() => cropper.current?.reset()}>Reset crop</button></div>}
    {animated && <p className="form-hint">GIF animation is preserved. Animated images are saved without cropping.</p>}
    {error && <p className="alert alert--error" role="alert">{error}</p>}
    <p className="form-hint">JPG, PNG, GIF or WebP · Max {maxMB} MB{!avatar && ' · Recommended 1200 × 400px'}</p>
    <input ref={fileInput} className="ps-sr-only" id={`${id}-file`} type="file" accept="image/jpeg,image/png,image/gif,image/webp" aria-label={`Choose ${label}`} disabled={busy || committed} onChange={choose} />
    <div className="profile-image-dialog__actions">
      {!committed && <div className="profile-image-dialog__file-actions"><button type="button" className="btn btn--ghost" autoFocus disabled={busy} onClick={() => fileInput.current.click()}>{selection ? 'Choose another image' : avatar && current ? 'Change picture' : 'Choose image'}</button>
        {avatar && current && <button type="button" className="btn btn--danger-ghost" disabled={busy} onClick={remove}>Delete picture</button>}</div>}
      <div className="profile-image-dialog__commit-actions"><button type="button" className="btn btn--ghost" disabled={busy} onClick={close}>{committed ? 'Done' : 'Cancel'}</button>
      {committed ? <button type="button" className="btn btn--primary" disabled={busy} onClick={async () => { if (pending.current) return; pending.current = true; setBusy(true); setError(''); try { await refresh() } finally { pending.current = false; if (alive.current) setBusy(false) } }}>Refresh profile</button>
        : (!avatar || selection) && <button type="button" className="btn btn--primary" disabled={busy || !selection || !ready} onClick={save}>{busy ? 'Saving…' : 'Save picture'}</button>}
      </div>
    </div>
    <span className="ps-sr-only" role="status">{busy ? 'Updating your picture…' : committed ? 'Your picture was saved.' : ''}</span>
  </dialog>
}
