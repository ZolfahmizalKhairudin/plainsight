import PressButton from './PressButton'
import { useEffect, useId, useRef, useState } from 'react'
import { GlassSlider } from '@zakisheriff/liquid-glass'
import { GlassAction } from './GlassControls'
import { useGlassAvailable } from '../services/useLiquidGlass'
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

function CropSlider({ native, onChange, ...props }) {
  const className = 'profile-image-dialog__slider'
  return native ? (
    <input
      className={className}
      type="range"
      onChange={event => onChange(event.currentTarget.valueAsNumber)}
      {...props}
    />
  ) : (
    <GlassSlider className={className} onChange={onChange} {...props} />
  )
}

function cropGeometry(editor) {
  const frame = editor.getContainerData()
  const canvas = editor.getCanvasData()
  const { naturalWidth, naturalHeight, rotate = 0 } = editor.getImageData()
  const angle = (rotate * Math.PI) / 180
  const cosine = Math.cos(angle),
    sine = Math.sin(angle)
  // Project the fixed frame onto the rotated image axes to keep every corner covered.
  const projectedWidth = frame.width * Math.abs(cosine) + frame.height * Math.abs(sine)
  const projectedHeight = frame.width * Math.abs(sine) + frame.height * Math.abs(cosine)
  return {
    frame,
    canvas,
    cosine,
    sine,
    naturalWidth,
    naturalHeight,
    projectedWidth,
    projectedHeight,
    minScale: Math.max(projectedWidth / naturalWidth, projectedHeight / naturalHeight),
    scale: canvas.width / canvas.naturalWidth,
  }
}

function zoomAtFrameCenter(editor, percent) {
  const { frame, minScale } = cropGeometry(editor)
  editor.zoomTo((minScale * percent) / 100, { x: frame.width / 2, y: frame.height / 2 })
}

function constrainCropPan(editor, geometry) {
  const { frame, canvas, cosine, sine, naturalWidth, naturalHeight, projectedWidth, projectedHeight, scale } = geometry
  const x = canvas.left + (canvas.width - frame.width) / 2
  const y = canvas.top + (canvas.height - frame.height) / 2
  const limitX = Math.max(0, (naturalWidth * scale - projectedWidth) / 2)
  const limitY = Math.max(0, (naturalHeight * scale - projectedHeight) / 2)
  const u = Math.max(-limitX, Math.min(limitX, cosine * x + sine * y))
  const v = Math.max(-limitY, Math.min(limitY, -sine * x + cosine * y))
  const left = (frame.width - canvas.width) / 2 + cosine * u - sine * v
  const top = (frame.height - canvas.height) / 2 + sine * u + cosine * v
  if (Math.abs(left - canvas.left) > 0.05 || Math.abs(top - canvas.top) > 0.05) editor.moveTo(left, top)
}

export default function ProfileImageDialog({ kind, onClose, onSaved }) {
  const { user, refreshUser } = useAuth()
  const avatar = kind === 'avatar',
    label = avatar ? 'profile picture' : 'cover photo',
    maxMB = avatar ? 2 : 5
  const dialog = useRef(null),
    fileInput = useRef(null),
    cropper = useRef(null)
  const objectUrl = useRef(null),
    pending = useRef(false),
    alive = useRef(true)
  const [selection, setSelection] = useState(null),
    [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [committed, setCommitted] = useState('')
  const [zoom, setZoom] = useState(MIN_ZOOM)
  const [rotation, setRotation] = useState(0)
  const id = useId()
  const nativeSlider = !useGlassAvailable()
  const current = user?.[kind] ? assetUrl(user[kind]) : null
  const animated = selection?.file.type === 'image/gif'
  const source = selection?.url || current
  const cropping = !!selection && !animated
  const cropDisabled = busy || !ready || !!committed

  useEffect(() => {
    alive.current = true
    const modal = dialog.current
    const active = document.activeElement,
      overflow = document.body.style.overflow
    modal.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      alive.current = false
      cropper.current?.destroy()
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
      modal.close()
      document.body.style.overflow = overflow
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
    if (committed)
      onSaved(`${avatar ? 'Profile picture' : 'Cover photo'} ${committed}. Reload the page to refresh your profile.`)
    onClose()
  }
  const choose = event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || pending.current || committed) return
    setError('')
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, GIF or WebP image.')
      return
    }
    if (!file.size || file.size > maxMB * 1024 * 1024) {
      setError(`Choose a non-empty image no larger than ${maxMB} MB.`)
      return
    }
    cropper.current?.destroy()
    cropper.current = null
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    const url = URL.createObjectURL(file)
    objectUrl.current = url
    setReady(false)
    setZoom(MIN_ZOOM)
    setRotation(0)
    setSelection({ file, url })
  }
  const imageLoaded = event => {
    if (!selection || event.currentTarget.getAttribute('src') !== objectUrl.current) return
    if (animated) {
      setReady(true)
      return
    }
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
      wheelZoomRatio: 0.035,
      background: false,
      center: false,
      ready() {
        if (alive.current) setReady(true)
      },
      crop() {
        const editor = cropper.current
        if (!editor || !alive.current) return
        const geometry = cropGeometry(editor)
        const percent = (geometry.scale / geometry.minScale) * 100
        if (!Number.isFinite(percent)) return
        if (percent < MIN_ZOOM - 0.001) {
          zoomAtFrameCenter(editor, MIN_ZOOM)
          return
        }
        constrainCropPan(editor, geometry)
        setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(percent))))
      },
      zoom(event) {
        const editor = cropper.current
        if (!editor) return
        const { minScale } = cropGeometry(editor)
        if (event.detail.ratio < minScale - 1e-8 || event.detail.ratio > (minScale * MAX_ZOOM) / 100 + 1e-8)
          event.preventDefault()
      },
    })
  }
  const changeZoom = value => {
    const editor = cropper.current
    if (!editor || cropDisabled) return
    zoomAtFrameCenter(editor, value)
  }
  const changeRotation = angle => {
    const editor = cropper.current
    if (!editor || cropDisabled) return
    editor.rotateTo(angle)
    zoomAtFrameCenter(editor, zoom)
    const frame = editor.getContainerData()
    const image = editor.getCanvasData()
    editor.moveTo((frame.width - image.width) / 2, (frame.height - image.height) / 2)
    setRotation(angle)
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
      if (alive.current)
        setError(`Your image was ${operation}, but the profile could not refresh. Select Refresh profile to try again.`)
    }
  }
  const save = async () => {
    if (pending.current || !selection || !ready || committed) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      let file = selection.file
      if (!animated) {
        const canvas = cropper.current?.getCroppedCanvas({
          width: avatar ? 300 : 1200,
          height: avatar ? 300 : 400,
          fillColor: '#fff',
        })
        if (!canvas) throw new Error('Wait for the image preview to load.')
        file = await new Promise((resolve, reject) =>
          canvas.toBlob(
            blob => (blob ? resolve(blob) : reject(new Error('Could not prepare this image. Choose another file.'))),
            'image/jpeg',
            0.9
          )
        )
      }
      if (file.size > maxMB * 1024 * 1024) throw new Error(`The saved image must be ${maxMB} MB or smaller.`)
      const filename = animated ? `${kind}.gif` : `${kind}.jpg`
      if (directDocumentUploads && !avatar) {
        const ticket = await uploadToTemporaryStorage(file, { filename, purpose: 'cover' })
        await api.post('/users/cover/stored-upload', { ticket })
      } else {
        const body = new FormData()
        body.append('file', file, filename)
        await api.post(`/users/${kind}`, body)
      }
      if (alive.current) {
        setCommitted('saved')
        await refresh('saved')
      }
    } catch (err) {
      if (alive.current) setError(getErrorMessage(err, err.message || 'Could not save the image.'))
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }
  const remove = async () => {
    if (pending.current || !current || committed) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await api.delete(`/users/${kind}`)
      if (alive.current) {
        setCommitted('deleted')
        await refresh('deleted')
      }
    } catch (err) {
      if (alive.current) setError(getErrorMessage(err, `Could not delete the ${label}.`))
    } finally {
      pending.current = false
      if (alive.current) setBusy(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      className="site-dialog profile-image-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      onCancel={event => {
        event.preventDefault()
        close()
      }}
    >
      <header className="profile-image-dialog__header">
        <h2 id={`${id}-title`}>Edit {label}</h2>
        <PressButton
          type="button"
          className="btn btn--ghost profile-image-dialog__close"
          aria-label={`Close ${label} editor`}
          disabled={busy}
          onClick={close}
        >
          <svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </PressButton>
      </header>
      <p id={`${id}-description`}>Choose an image, adjust the crop and save it.</p>
      <div
        className={`profile-image-dialog__canvas${cropping ? ' is-cropping' : ''}${avatar ? ' is-avatar' : ' is-cover'}`}
      >
        {cropping ? (
          <div
            className="profile-image-dialog__editor"
            role="group"
            aria-label={`Crop ${label}`}
            aria-describedby={`${id}-crop-help`}
            tabIndex={cropDisabled ? -1 : 0}
            onKeyDown={panWithKeys}
          >
            <img
              key={source}
              src={source}
              alt={`New ${label} preview`}
              onLoad={imageLoaded}
              onError={() => {
                setReady(false)
                setError('Could not read this image. Choose another file.')
              }}
            />
          </div>
        ) : source ? (
          <img
            key={source}
            src={source}
            alt={selection ? `New ${label} preview` : `Current ${label}`}
            onLoad={imageLoaded}
            onError={() => {
              setReady(false)
              setError('Could not read this image. Choose another file.')
            }}
          />
        ) : (
          <div className="profile-image-dialog__empty">
            {avatar ? <span>{user?.name?.substring(0, 2).toUpperCase()}</span> : <span>No cover photo yet</span>}
          </div>
        )}
      </div>
      {selection && <p className="profile-image-dialog__file">{selection.file.name}</p>}
      {cropping && (
        <div className="profile-image-dialog__crop">
          <p id={`${id}-crop-help`} className="form-hint">
            Drag or use the arrow keys to position the image. Pinch, scroll or use the slider to zoom.
          </p>
          <div className="profile-image-dialog__crop-actions">
            <label htmlFor={`${id}-zoom`}>Zoom</label>
            <CropSlider
              native={nativeSlider}
              id={`${id}-zoom`}
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={1}
              value={zoom}
              aria-valuetext={`${zoom} percent`}
              disabled={cropDisabled}
              onChange={changeZoom}
            />
            <span className="profile-image-dialog__zoom-value" aria-hidden="true">
              {zoom}%
            </span>
          </div>
          <div className="profile-image-dialog__crop-actions">
            <label htmlFor={`${id}-rotation`}>Rotation</label>
            <CropSlider
              native={nativeSlider}
              id={`${id}-rotation`}
              min={-180}
              max={180}
              step={1}
              value={rotation}
              aria-valuetext={`${rotation} degrees`}
              disabled={cropDisabled}
              onChange={changeRotation}
            />
            <span className="profile-image-dialog__zoom-value" aria-hidden="true">
              {rotation}°
            </span>
          </div>
          <GlassAction
            className="btn btn--ghost btn--sm profile-image-dialog__reset"
            type="button"
            disabled={cropDisabled}
            onClick={() => {
              cropper.current?.reset()
              setRotation(0)
            }}
          >
            Reset crop
          </GlassAction>
        </div>
      )}
      {animated && <p className="form-hint">GIF animation is preserved. Animated images are saved without cropping.</p>}
      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}
      <p className="form-hint">
        JPG, PNG, GIF or WebP · Max {maxMB} MB{!avatar && ' · Recommended 1200 × 400px'}
      </p>
      <input
        ref={fileInput}
        className="ps-sr-only"
        id={`${id}-file`}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        aria-label={`Choose ${label}`}
        disabled={busy || committed}
        onChange={choose}
      />
      <div className="profile-image-dialog__actions">
        {!committed && (
          <div className="profile-image-dialog__file-actions">
            <GlassAction className="btn btn--ghost" autoFocus disabled={busy} onClick={() => fileInput.current.click()}>
              Choose image
            </GlassAction>
            <GlassAction className="btn btn--danger-ghost" destructive disabled={busy || !current} onClick={remove}>
              Delete image
            </GlassAction>
          </div>
        )}
        <div className="profile-image-dialog__commit-actions">
          {committed ? (
            <PressButton
              type="button"
              className="btn btn--primary"
              disabled={busy}
              onClick={async () => {
                if (pending.current) return
                pending.current = true
                setBusy(true)
                setError('')
                try {
                  await refresh(committed)
                } finally {
                  pending.current = false
                  if (alive.current) setBusy(false)
                }
              }}
            >
              Refresh profile
            </PressButton>
          ) : (
            <GlassAction
              className="btn btn--primary"
              variant="filled"
              tint="var(--accent)"
              disabled={busy || !selection || !ready}
              onClick={save}
            >
              Save image
            </GlassAction>
          )}
        </div>
      </div>
      <span className="ps-sr-only" role="status">
        {busy ? 'Updating your picture…' : committed ? `Your image was ${committed}.` : ''}
      </span>
    </dialog>
  )
}
