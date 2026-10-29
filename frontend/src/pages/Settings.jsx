import { promptDialog as psPromptDialog } from '../services/dialogs'
import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import api, { assetUrl, getErrorMessage } from '../services/api'
import Cropper from 'cropperjs'
import 'cropperjs/dist/cropper.css'

export default function Settings() {
  const { user, refreshUser, logout } = useAuth()
  const navigate = useNavigate()
  const [success, setSuccess] = useState('')
  const [error, setError]     = useState('')

  // Profile form
  const [profile, setProfile] = useState({
    first_name: user?.first_name || user?.name || '', last_name: user?.last_name || '', username: user?.username || '', email: user?.email || '',
    role: user?.role || 'Individual', company: user?.company || '',
  })

  const [emailStep, setEmailStep] = useState('')
  const [emailChallenge, setEmailChallenge] = useState('')
  const [pendingEmail, setPendingEmail] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [emailNotice, setEmailNotice] = useState('')
  const [profileBusy, setProfileBusy] = useState(false)

  // Password form
  const [pw, setPw] = useState({ current_password:'', password:'', confirm:'' })

  // Avatar/Cover
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar ? assetUrl(user.avatar) : null)
  const [coverPreview,  setCoverPreview]  = useState(user?.cover  ? assetUrl(user.cover)  : null)
  const cropModalRef  = useRef(null)
  const coverModalRef = useRef(null)
  const cropImgRef    = useRef(null)
  const coverImgRef   = useRef(null)
  const cropperRef    = useRef(null)
  const coverCropperRef = useRef(null)

  useEffect(() => () => {
    cropperRef.current?.destroy()
    coverCropperRef.current?.destroy()
  }, [])

  const validImage = (file, maxMB) => {
    if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
      toast('Choose a JPG, PNG, GIF or WebP image.', 'error')
      return false
    }
    if (file.size > maxMB * 1024 * 1024) {
      toast(`Image must be ${maxMB} MB or smaller.`, 'error')
      return false
    }
    return true
  }


  const toast = (msg, type='success') => {
    setSuccess(''); setError('')
    type === 'success' ? setSuccess(msg) : setError(msg)
    setTimeout(() => { setSuccess(''); setError('') }, 4000)
  }

  const saveProfile = async e => {
    e.preventDefault()
    if (profileBusy) return
    setProfileBusy(true)
    try {
      const { email, ...details } = profile
      const emailChanged = email.trim().toLowerCase() !== user.email.toLowerCase()
      if (emailChanged) {
        const { data } = await api.post('/auth/me/email-change', { email, current_password: emailPassword })
        setEmailStep('old'); setPendingEmail(email.trim().toLowerCase())
        setEmailChallenge(data.challenge_id); setEmailCode(''); setEmailPassword(''); setEmailNotice(data.message)
      }
      await api.put('/auth/me', details)
      await refreshUser()
      toast(emailChanged ? 'Profile saved. Complete email verification below.' : 'Profile updated successfully.')
    } catch (err) { toast(getErrorMessage(err, 'Failed to update profile'), 'error') }
    finally { setProfileBusy(false) }
  }

  const verifyEmailChange = async e => {
    e.preventDefault()
    if (profileBusy) return
    setProfileBusy(true)
    try {
      const { data } = await api.post(`/auth/me/email-change/${emailStep === 'old' ? 'approve' : 'confirm'}`, { challenge_id: emailChallenge, code: emailCode })
      if (emailStep === 'old') {
        setEmailStep('new'); setEmailChallenge(data.challenge_id); setEmailCode(''); setEmailNotice(data.message)
      } else {
        await refreshUser(); setProfile(p => ({ ...p, email: data.email }))
        setEmailStep(''); setEmailCode(''); setEmailNotice('Email address verified and updated successfully.')
      }
    } catch (err) { toast(getErrorMessage(err, 'Could not verify email'), 'error') }
    finally { setProfileBusy(false) }
  }

  const savePassword = async e => {
    e.preventDefault()
    if (pw.password !== pw.confirm) return toast('Passwords do not match', 'error')
    try {
      await api.put('/auth/me/password', { current_password: pw.current_password, password: pw.password })
      setPw({ current_password:'', password:'', confirm:'' })
      logout(); navigate('/login', { state: { message: 'Password changed. Sign in again.' } })
    } catch (err) {
      toast(getErrorMessage(err, 'Failed to change password'), 'error')
    }
  }

  const openAvatarCrop = e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file || !validImage(file, 2)) return
    const reader = new FileReader()
    reader.onload = ev => {
      if (file.type === 'image/gif') {
        setAvatarPreview(ev.target.result)
        uploadBase64Avatar(ev.target.result)
        return
      }
      cropImgRef.current.src = ev.target.result
      cropModalRef.current.style.display = 'flex'
      if (cropperRef.current) cropperRef.current.destroy()
      cropperRef.current = new Cropper(cropImgRef.current, { aspectRatio: 1, viewMode: 1 })
    }
    reader.readAsDataURL(file)
  }

  const applyAvatarCrop = () => {
    const canvas = cropperRef.current?.getCroppedCanvas({ width: 300, height: 300 })
    if (!canvas) return toast('Wait for the image to load.', 'error')
    const base64 = canvas.toDataURL('image/jpeg', 0.9)
    setAvatarPreview(base64)
    uploadBase64Avatar(base64)
    cropModalRef.current.style.display = 'none'
    cropperRef.current.destroy()
  }

  const uploadBase64Avatar = async (base64) => {
    const blob = await fetch(base64).then(r => r.blob())
    const form = new FormData()
    form.append('file', blob, blob.type === 'image/gif' ? 'avatar.gif' : 'avatar.jpg')
    try {
      await api.post('/users/avatar', form)
      await refreshUser()
      toast('Profile picture updated.')
    } catch (err) { setAvatarPreview(assetUrl(user?.avatar)); toast(getErrorMessage(err, 'Failed to upload avatar'), 'error') }
  }

  const removeAvatar = async () => {
    try {
      await api.delete('/users/avatar')
      setAvatarPreview(null)
      await refreshUser()
      toast('Profile picture removed.')
    } catch (err) { toast(getErrorMessage(err, 'Could not remove profile picture'), 'error') }
  }

  const openCoverCrop = e => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file || !validImage(file, 5)) return
    const reader = new FileReader()
    reader.onload = ev => {
      if (file.type === 'image/gif') {
        setCoverPreview(ev.target.result)
        uploadBase64Cover(ev.target.result)
        return
      }
      coverImgRef.current.src = ev.target.result
      coverModalRef.current.style.display = 'flex'
      if (coverCropperRef.current) coverCropperRef.current.destroy()
      coverCropperRef.current = new Cropper(coverImgRef.current, { aspectRatio: 3, viewMode: 1 })
    }
    reader.readAsDataURL(file)
  }

  const applyCoverCrop = () => {
    const canvas = coverCropperRef.current?.getCroppedCanvas({ width: 1200, height: 400 })
    if (!canvas) return toast('Wait for the image to load.', 'error')
    const base64 = canvas.toDataURL('image/jpeg', 0.9)
    setCoverPreview(base64)
    uploadBase64Cover(base64)
    coverModalRef.current.style.display = 'none'
    coverCropperRef.current.destroy()
  }

  const uploadBase64Cover = async (base64) => {
    const blob = await fetch(base64).then(r => r.blob())
    const form = new FormData()
    form.append('file', blob, blob.type === 'image/gif' ? 'cover.gif' : 'cover.jpg')
    try {
      await api.post('/users/cover', form)
      await refreshUser()
      toast('Cover photo updated.')
    } catch (err) { setCoverPreview(assetUrl(user?.cover)); toast(getErrorMessage(err, 'Failed to upload cover'), 'error') }
  }

  const deleteAccount = async () => {
    if (await psPromptDialog('Type DELETE to confirm:') !== 'DELETE') return
    try {
      await api.delete('/auth/me')
      logout()
      navigate('/')
    } catch (err) { toast(getErrorMessage(err, 'Could not delete account'), 'error') }
  }

  return (
    <div className="page-container page-container--narrow">
      <Link to="/profile" className="back-link">
  &larr; Back to profile
</Link>

<div className="page-header">
  <h1 className="page-title">Settings</h1>
</div>

      {success && <div className="toast toast--success">{success}</div>}
      {error   && <div className="toast toast--error">{error}</div>}

      {/* Profile */}
      <div className="card settings-section animate-fade-in">
        <h2 className="settings-section__title">Profile information</h2>
        <form onSubmit={saveProfile}>
          <div className="form-grid">
            <div className="form-group">
              <label className="label" htmlFor="profile-first_name">First name</label>
              <input id="profile-first_name" className="input" type="text" maxLength={100} autoComplete="given-name" value={profile.first_name || ''} onChange={e => setProfile({...profile, first_name: e.target.value})} required />
              
            </div>
<div className="form-group">
              <label className="label" htmlFor="profile-last_name">Last name</label>
              <input id="profile-last_name" className="input" type="text" maxLength={100} autoComplete="family-name" value={profile.last_name || ''} onChange={e => setProfile({...profile, last_name: e.target.value})} required />
              
            </div>
<div className="form-group">
              <label className="label" htmlFor="profile-username">Username</label>
              <input id="profile-username" className="input" type="text" maxLength={30} minLength={3} pattern="[a-z0-9_]{3,30}" autoCapitalize="none" autoComplete="username" value={profile.username || ''} onChange={e => setProfile({...profile, username: e.target.value.toLowerCase()})} required />
              <p className="form-hint">3–30 lowercase letters, numbers or underscores. Must be unique.</p>
            </div>
            <div className="form-group">
              <label className="label" htmlFor="profile-email">Email address</label>
              <input id="profile-email" className="input" type="email" disabled={!!emailStep || profileBusy} value={profile.email} onChange={e => setProfile({...profile,email:e.target.value})} required/>
              <p className="form-hint">Changing your email requires approval through your current address, then verification of the new address.</p>
              {!emailStep && profile.email.trim().toLowerCase() !== user.email.toLowerCase() && <>
                <label className="label" htmlFor="email-change-password">Current password to change email</label>
                <input id="email-change-password" className="input" type="password" autoComplete="current-password" value={emailPassword} onChange={e => setEmailPassword(e.target.value)} required />
              </>}
            </div>
            <div className="form-group">
              <label className="label">Role</label>
              <select className="input" value={profile.role} onChange={e => setProfile({...profile,role:e.target.value})}>
                {['Individual','Legal Professional','Business Owner','Developer','Other'].map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="label">Company</label>
              <input className="input" type="text" maxLength={100} value={profile.company} onChange={e => setProfile({...profile,company:e.target.value})} placeholder="Optional"/>
            </div>
          </div>

          {/* Avatar */}
          <div className="form-group">
            <label className="label">Profile picture</label>
            <div style={{display:'flex',alignItems:'center',gap:'16px',marginBottom:'12px'}}>
              <div className="profile-avatar" style={{flexShrink:0}}>
                {avatarPreview
                  ? <img src={avatarPreview} alt="avatar" style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:'50%'}}/>
                  : user?.name?.substring(0,2).toUpperCase()}
              </div>
              <div>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => document.getElementById('avatarInput').click()}>Change picture</button>
                {avatarPreview && <button type="button" className="btn btn--danger-ghost btn--sm" style={{marginLeft:'6px'}} onClick={removeAvatar}>Remove</button>}
                <p className="form-hint" style={{marginTop:'6px'}}>JPG, PNG, GIF or WebP · Max 2 MB</p>
              </div>
            </div>
            <input type="file" id="avatarInput" accept="image/jpeg,image/png,image/gif,image/webp" style={{display:'none'}} onChange={openAvatarCrop}/>
          </div>

          {/* Cover */}
          <div className="form-group">
            <label className="label">Cover photo</label>
            <div style={{position:'relative',height:'120px',borderRadius:'var(--radius)',overflow:'hidden',background:'var(--surface-3)',marginBottom:'8px',cursor:'pointer'}}
              onClick={() => document.getElementById('coverInput').click()}>
              {coverPreview
                ? <img src={coverPreview} style={{width:'100%',height:'100%',objectFit:'cover'}}/>
                : <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100%',color:'var(--ink-3)',fontSize:'13px'}}>Click to upload cover photo</div>}
            </div>
            <input type="file" id="coverInput" accept="image/jpeg,image/png,image/gif,image/webp" style={{display:'none'}} onChange={openCoverCrop}/>
            <p className="form-hint">JPG, PNG, GIF or WebP · Max 5 MB · Recommended 1200×400px</p>
          </div>

          <button type="submit" className="btn btn--primary" disabled={profileBusy || !!emailStep}>{profileBusy ? 'Please wait…' : 'Save profile'}</button>
        </form>
      </div>

      {emailNotice && <div className="alert" role="status">{emailNotice}</div>}
      {emailStep && <div className="card settings-section">
        <h2 className="settings-section__title">{emailStep === 'old' ? 'Verify current email' : 'Verify new email'}</h2>
        <p>Enter the code sent to {emailStep === 'old' ? user.email : pendingEmail}. Your email remains {user.email} until both steps are complete.</p>
        <form onSubmit={verifyEmailChange}>
          <div className="form-group">
            <label className="label" htmlFor="email-change-code">Verification code</label>
            <input id="email-change-code" className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={emailCode} onChange={e => setEmailCode(e.target.value.replace(/\D/g, ''))} required />
            <p className="form-hint">Expires in 10 minutes. To resend or correct the address, cancel and save your profile again after one minute.</p>
          </div>
          <button className="btn btn--primary" disabled={profileBusy}>{profileBusy ? 'Verifying…' : 'Verify email'}</button>
          <button type="button" className="btn btn--ghost" disabled={profileBusy} onClick={async () => {
            setProfileBusy(true)
            try {
              const { data } = await api.post('/auth/me/email-change/cancel')
              setEmailStep(''); setEmailCode(''); setEmailNotice(data.message)
            } catch (err) { toast(getErrorMessage(err, 'Could not cancel email change'), 'error') }
            finally { setProfileBusy(false) }
          }}>Cancel</button>
        </form>
      </div>}

      {/* Crop modals */}
      <div ref={cropModalRef} style={{display:'none',position:'fixed',inset:0,background:'rgba(0,0,0,.7)',zIndex:9999,alignItems:'center',justifyContent:'center'}}>
        <div style={{background:'var(--surface-2)',borderRadius:'var(--radius-lg)',padding:'24px',width:'90%',maxWidth:'480px'}}>
          <h3 style={{fontFamily:'var(--font-serif)',marginBottom:'16px',color:'var(--ink)'}}>Crop your photo</h3>
          <div style={{maxHeight:'360px',overflow:'hidden'}}><img ref={cropImgRef} style={{maxWidth:'100%'}}/></div>
          <div style={{display:'flex',gap:'8px',marginTop:'16px',justifyContent:'flex-end'}}>
            <button className="btn btn--ghost" onClick={() => { cropModalRef.current.style.display='none'; cropperRef.current?.destroy() }}>Cancel</button>
            <button className="btn btn--primary" onClick={applyAvatarCrop}>Apply</button>
          </div>
        </div>
      </div>

      <div ref={coverModalRef} style={{display:'none',position:'fixed',inset:0,background:'rgba(0,0,0,.7)',zIndex:9999,alignItems:'center',justifyContent:'center'}}>
        <div style={{background:'var(--surface-2)',borderRadius:'var(--radius-lg)',padding:'24px',width:'90%',maxWidth:'640px'}}>
          <h3 style={{fontFamily:'var(--font-serif)',marginBottom:'16px',color:'var(--ink)'}}>Crop cover photo</h3>
          <div style={{maxHeight:'300px',overflow:'hidden'}}><img ref={coverImgRef} style={{maxWidth:'100%'}}/></div>
          <div style={{display:'flex',gap:'8px',marginTop:'16px',justifyContent:'flex-end'}}>
            <button className="btn btn--ghost" onClick={() => { coverModalRef.current.style.display='none'; coverCropperRef.current?.destroy() }}>Cancel</button>
            <button className="btn btn--primary" onClick={applyCoverCrop}>Apply</button>
          </div>
        </div>
      </div>

      {/* Password */}
      <div className="card settings-section animate-fade-in" style={{animationDelay:'.05s'}}>
        <h2 className="settings-section__title">Change password</h2>
        <form onSubmit={savePassword}>
          <div className="form-group">
            <label className="label">Current password</label>
            <input className="input" type="password" value={pw.current_password} onChange={e => setPw({...pw,current_password:e.target.value})} required/>
          </div>
          <div className="form-grid">
            <div className="form-group">
              <label className="label">New password</label>
              <input className="input" type="password" minLength={8} maxLength={72} value={pw.password} onChange={e => setPw({...pw,password:e.target.value})} required/>
            </div>
            <div className="form-group">
              <label className="label">Confirm password</label>
              <input className="input" type="password" value={pw.confirm} onChange={e => setPw({...pw,confirm:e.target.value})} required/>
            </div>
          </div>
          <button type="submit" className="btn btn--primary">Update password</button>
        </form>
      </div>

      {/* Danger zone */}
      <div className="card settings-section settings-section--danger animate-fade-in" style={{animationDelay:'.1s'}}>
        <h2 className="settings-section__title settings-section__title--danger">Danger zone</h2>
        <p className="settings-desc">Deleting your account is permanent and cannot be undone.</p>
        <button className="btn btn--danger" onClick={deleteAccount}>Delete my account</button>
      </div>
    </div>
  )
}
