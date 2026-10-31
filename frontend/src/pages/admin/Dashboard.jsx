import PageIntro from '../../components/PageIntro'
import { confirmDialog as psConfirmDialog } from '../../services/dialogs'
import AdminActivity from './AdminActivity'
import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api, { assetUrl, getErrorMessage } from '../../services/api'

// ── Dashboard ────────────────────────────────────────────────────────────────
export function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/admin/dashboard').then(r => setData(r.data)).catch(err => setError(getErrorMessage(err, 'Could not load dashboard.')))
  }, [])

  if (error) return <div className="page-container"><p className="alert alert--error">{error}</p></div>
  if (!data) return <div className="page-container"><p style={{color:'var(--ink-3)'}}>Loading…</p></div>

  return (
    <div className="page-container">
      <PageIntro eyebrow="Administration" title="Admin dashboard" description="A clearer view of the people, documents and activity across Plainsight.">
        <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
          <Link to="/admin/users"    className="btn btn--ghost btn--sm">Users</Link>
          <Link to="/admin/analyses" className="btn btn--ghost btn--sm">Analyses</Link>
          <Link to="/admin/agreements" className="btn btn--ghost btn--sm">Saved agreements</Link>
        </div>
      </PageIntro>

      <div className="stats-grid animate-fade-in">
        <div className="stat-card card"><span className="stat-card__value">{data.total_users}</span><span className="stat-card__label">Total users</span></div>
        <div className="stat-card card"><span className="stat-card__value">{data.total_analyses}</span><span className="stat-card__label">Total analyses</span></div>
        <div className="stat-card card"><span className="stat-card__value" style={{color:'var(--danger)'}}>{data.high_risk}</span><span className="stat-card__label">High risk docs</span></div>
        <div className="stat-card card"><span className="stat-card__value" style={{color:'var(--accent)'}}>{data.ai_powered}</span><span className="stat-card__label">AI analyses</span></div>
      </div>

      <AdminActivity />
    </div>
  )
}

// ── Users list ───────────────────────────────────────────────────────────────
export function AdminUsers() {
  const [users, setUsers]   = useState([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const load = async (s='') => {
    setError('')
    try { const { data } = await api.get('/admin/users', { params: { search: s } }); setUsers(data) }
    catch (err) { setError(getErrorMessage(err, 'Could not load users.')) }
  }
  useEffect(() => { load() }, [])

  const del = async (id) => {
    if (!await psConfirmDialog('Delete this user?')) return
    try { await api.delete(`/admin/users/${id}`); await load(search) }
    catch (err) { setError(getErrorMessage(err, 'Could not delete user.')) }
  }

  return (
    <div className="page-container">
      <a href="/admin" className="back-link">← Dashboard</a>
      <h1 className="page-title">Users</h1>
      {error && <p className="alert alert--error" role="alert">{error}</p>}

      <div className="input-row" style={{marginBottom:'0'}}>
        <input className="input" type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, username or email…"/>
        <button className="btn btn--primary" onClick={() => load(search)}>Search</button>
        {search && <button className="btn btn--ghost" onClick={() => { setSearch(''); load('') }}>Clear</button>}
      </div>

      <div className="card animate-fade-in" style={{overflowX:'auto'}}>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:'calc(14px * var(--app-text-scale, 1))'}}>
          <thead>
            <tr style={{borderBottom:'1px solid var(--border)'}}>
              {['User','Role','Analyses','Joined','Actions'].map(h => (
                <th key={h} style={{textAlign:'left',padding:'10px 12px',color:'var(--ink-2)',fontWeight:500}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{borderBottom:'1px solid var(--border)'}}>
                <td style={{padding:'12px'}}>
                  <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                    <div className="navbar__avatar" style={{width:'32px',height:'32px',fontSize:'calc(11px * var(--app-text-scale, 1))',flexShrink:0}}>
                      {u.avatar ? <img src={assetUrl(u.avatar)} style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:'50%'}}/> : u.name.substring(0,2).toUpperCase()}
                    </div>
                    <div>
                      <div style={{fontWeight:500,color:'var(--ink)'}}>{u.name} {u.username && <small style={{color:'var(--ink-3)'}}> @{u.username}</small>} {u.is_admin && <span className="ai-badge">Admin</span>}</div>
                      <div style={{fontSize:'calc(12px * var(--app-text-scale, 1))',color:'var(--ink-3)'}}>{u.email}</div>
                    </div>
                  </div>
                </td>
                <td style={{padding:'12px',color:'var(--ink-2)'}}>{u.role || '—'}</td>
                <td style={{padding:'12px',color:'var(--ink-2)'}}>{u.analyses_count}</td>
                <td style={{padding:'12px',color:'var(--ink-3)',fontSize:'calc(13px * var(--app-text-scale, 1))'}}>{u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}) : '—'}</td>
                <td style={{padding:'12px'}}>
                  <div style={{display:'flex',gap:'6px'}}>
                    <Link to={`/admin/users/${u.id}/edit`} className="btn btn--ghost btn--sm">Edit</Link>
                    <button className="btn btn--danger-ghost btn--sm" onClick={() => del(u.id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Edit user ────────────────────────────────────────────────────────────────
export function AdminEditUser() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [userData, setUserData] = useState(null)
  const [analyses, setAnalyses] = useState([])
  const [success, setSuccess]   = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/admin/users/${id}`).then(r => {
      setUserData(r.data)
      setAnalyses(r.data.analyses || [])
    }).catch(err => setError(getErrorMessage(err, 'Could not load user.')))
  }, [id])

  const save = async e => {
    e.preventDefault()
    setError('')
    setSuccess('')
    try {
      const { first_name, last_name, username, email, role, company, is_admin } = userData
      await api.put(`/admin/users/${id}`, { first_name, last_name, username, email, role, company, is_admin })
      setSuccess('User updated.')
    } catch (err) { setError(getErrorMessage(err, 'Could not update user.')) }
  }

  if (error && !userData) return <div className="page-container"><p className="alert alert--error">{error}</p></div>
  if (!userData) return <div className="page-container"><p style={{color:'var(--ink-3)'}}>Loading…</p></div>

  return (
    <div className="page-container page-container--narrow">
      <Link to="/admin/users" className="back-link">← Back to users</Link>
      <PageIntro eyebrow="Administration · Account" title="Edit user" description={userData.name} />

      <div className="card animate-fade-in">
        <h2 className="settings-section__title">Profile details</h2>
        {error && <p className="alert alert--error" role="alert">{error}</p>}
        {success && <div className="toast toast--success">{success}</div>}
        <form onSubmit={save}>
          <div className="form-grid">
            <div className="form-group">
              <label className="label" htmlFor="userData-first_name">First name</label>
              <input id="userData-first_name" className="input" type="text" maxLength={100} autoComplete="given-name" value={userData.first_name || ''} onChange={e => setUserData({...userData, first_name: e.target.value})} required />
              
            </div>
<div className="form-group">
              <label className="label" htmlFor="userData-last_name">Last name</label>
              <input id="userData-last_name" className="input" type="text" maxLength={100} autoComplete="family-name" value={userData.last_name || ''} onChange={e => setUserData({...userData, last_name: e.target.value})} required />
              
            </div>
<div className="form-group">
              <label className="label" htmlFor="userData-username">Username</label>
              <input id="userData-username" className="input" type="text" maxLength={30} minLength={3} pattern="[a-z0-9_]{3,30}" autoCapitalize="none" autoComplete="username" value={userData.username || ''} onChange={e => setUserData({...userData, username: e.target.value.toLowerCase()})} required />
              <p className="form-hint">3–30 lowercase letters, numbers or underscores. Must be unique.</p>
            </div>
            <div className="form-group"><label className="label">Email</label><input className="input" type="email" value={userData.email} onChange={e => setUserData({...userData,email:e.target.value})} required/></div>
            <div className="form-group">
              <label className="label">Role</label>
              <select className="input" value={userData.role || ''} onChange={e => setUserData({...userData,role:e.target.value})}>
                {['Individual','Legal Professional','Business Owner','Developer','Other'].map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div className="form-group"><label className="label">Company</label><input className="input" value={userData.company || ''} onChange={e => setUserData({...userData,company:e.target.value})}/></div>
          </div>
          <div className="form-group">
            <label className="checkbox-label">
              <input type="checkbox" checked={userData.is_admin} onChange={e => setUserData({...userData,is_admin:e.target.checked})}/>
              Admin privileges
            </label>
          </div>
          <div style={{display:'flex',gap:'8px'}}>
            <button type="submit" className="btn btn--primary">Save changes</button>
            <Link to="/admin/users" className="btn btn--ghost">Cancel</Link>
          </div>
        </form>
      </div>

      <div className="card animate-fade-in" style={{animationDelay:'.05s'}}>
        <div className="card-header"><h2 className="card-title">Analyses ({analyses.length})</h2></div>
        <div className="analyses-list analyses-list--compact">
          {analyses.length === 0 && <p style={{color:'var(--ink-3)',fontSize:'calc(14px * var(--app-text-scale, 1))',padding:'12px 0'}}>No analyses yet.</p>}
          {analyses.map(a => (
            <div key={a.id} className="analysis-row">
              <div className="analysis-row__info">
                <div className="analysis-row__file">{a.file_name}</div>
                <div className="analysis-row__meta">{a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}</div>
              </div>
              <span className="risk-badge" style={{color:a.risk_color.text,background:a.risk_color.bg,borderColor:a.risk_color.border}}>{a.risk_label}</span>
              <Link to={`/admin/analyses/${a.id}`} className="btn btn--ghost btn--sm">View</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Admin analyses ───────────────────────────────────────────────────────────
export function AdminAnalyses() {
  const [analyses, setAnalyses] = useState([])
  const [search, setSearch]     = useState('')
  const [risk, setRisk]         = useState('')
  const [error, setError] = useState('')

  const load = async (nextSearch = search, nextRisk = risk) => {
    setError('')
    try { const { data } = await api.get('/admin/analyses', { params: { search: nextSearch, risk: nextRisk } }); setAnalyses(data) }
    catch (err) { setError(getErrorMessage(err, 'Could not load analyses.')) }
  }
  useEffect(() => { load() }, [])

  const del = async id => {
    if (!await psConfirmDialog('Delete this analysis?')) return
    try { await api.delete(`/admin/analyses/${id}`); await load() }
    catch (err) { setError(getErrorMessage(err, 'Could not delete analysis.')) }
  }

  return (
    <div className="page-container">
      <Link to="/admin" className="back-link">← Dashboard</Link>
      <h1 className="page-title">All analyses</h1>
      {error && <p className="alert alert--error" role="alert">{error}</p>}

      <div className="input-row">
        <input className="input" type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by filename…"/>
        <select className="input" style={{maxWidth:'160px'}} value={risk} onChange={e => setRisk(e.target.value)}>
          <option value="">All risk levels</option>
          {['high','medium','low','ok'].map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase()+r.slice(1)}</option>)}
        </select>
        <button className="btn btn--primary" onClick={() => load()}>Filter</button>
        {(search||risk) && <button className="btn btn--ghost" onClick={() => { setSearch(''); setRisk(''); load('', '') }}>Clear</button>}
      </div>

      <div className="card animate-fade-in" style={{overflowX:'auto'}}>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:'calc(14px * var(--app-text-scale, 1))'}}>
          <thead>
            <tr style={{borderBottom:'1px solid var(--border)'}}>
              {['File','User','Risk','AI','Date','Actions'].map(h => (
                <th key={h} style={{textAlign:'left',padding:'10px 12px',color:'var(--ink-2)',fontWeight:500}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {analyses.map(a => (
              <tr key={a.id} style={{borderBottom:'1px solid var(--border)'}}>
                <td style={{padding:'12px',fontWeight:500,color:'var(--ink)'}}>{a.file_name}</td>
                <td style={{padding:'12px',color:'var(--ink-2)'}}>{a.user_name}</td>
                <td style={{padding:'12px'}}><span className="risk-badge" style={{color:a.risk_color.text,background:a.risk_color.bg,borderColor:a.risk_color.border}}>{a.risk_label}</span></td>
                <td style={{padding:'12px'}}>{a.ai_powered ? <span className="ai-badge">✦ AI</span> : <span style={{color:'var(--ink-3)',fontSize:'calc(12px * var(--app-text-scale, 1))'}}>Regex</span>}</td>
               <td style={{
  padding: '12px',
  color: 'var(--ink-3)',
  fontSize:'calc(13px * var(--app-text-scale, 1))',
  whiteSpace: 'nowrap',
}}>
  {a.created_at
    ? new Date(a.created_at).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—'}
</td>
                <td style={{padding:'12px'}}>
                  <div style={{display:'flex',gap:'6px'}}>
                    <Link to={`/admin/analyses/${a.id}`} className="btn btn--ghost btn--sm">View</Link>
                    <button className="btn btn--danger-ghost btn--sm" onClick={() => del(a.id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default Dashboard
