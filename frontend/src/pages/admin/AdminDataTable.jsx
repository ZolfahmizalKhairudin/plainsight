import PageIntro from '../../components/PageIntro'
import { confirmDialog as psConfirmDialog } from '../../services/dialogs'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api, { assetUrl, getErrorMessage } from '../../services/api'
import './AdminDataTable.css'

const date = value => value ? new Date(value).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '\u2014'
export function Users() { return <AdminDataTable key="users" kind="users" /> }
export function Analyses() { return <AdminDataTable key="analyses" kind="analyses" /> }

function AdminDataTable({ kind }) {
  const users = kind === 'users'
  const [params, setParams] = useSearchParams()
  const appliedSearch = params.get('search') || ''
  const appliedRisk = users ? '' : params.get('risk') || ''
  const raw = Number(params.get('page'))
  const page = Number.isSafeInteger(raw) && raw > 0 ? raw : 1
  const [search, setSearch] = useState(appliedSearch)
  const [risk, setRisk] = useState(appliedRisk)
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  useEffect(() => { setSearch(appliedSearch); setRisk(appliedRisk) }, [appliedSearch, appliedRisk])
  useEffect(() => {
    const request = new AbortController()
    setBusy(true); setError('')
    api.get(`/admin/paged/${kind}`, { params: { search: appliedSearch, ...(users ? {} : { risk: appliedRisk }), page }, signal: request.signal })
      .then(({ data }) => {
        if (request.signal.aborted) return
        setData(data)
        if (data.page !== page) {
          const next = new URLSearchParams()
          if (appliedSearch) next.set('search', appliedSearch)
          if (appliedRisk) next.set('risk', appliedRisk)
          next.set('page', String(data.page))
          setParams(next, { replace: true })
        }
      }).catch(e => { if (!request.signal.aborted) setError(getErrorMessage(e, `Could not load ${kind}.`)) })
      .finally(() => { if (!request.signal.aborted) setBusy(false) })
    return () => request.abort()
  }, [kind, users, appliedSearch, appliedRisk, page, reload, setParams])
  function go(nextPage, nextSearch = appliedSearch, nextRisk = appliedRisk) {
    const next = new URLSearchParams()
    if (nextSearch) next.set('search', nextSearch)
    if (!users && nextRisk) next.set('risk', nextRisk)
    next.set('page', String(nextPage)); setParams(next)
  }
  function filter(event) { event.preventDefault(); go(1, search.trim(), risk); setReload(n => n + 1) }
  async function remove(id) {
    if (deleting || !await psConfirmDialog(`Permanently delete this ${users ? 'user account and its associated records' : 'analysis'}?`)) return
    setDeleting(true); setError('')
    try { await api.delete(`/admin/${kind}/${id}`); setReload(n => n + 1) }
    catch (e) { setError(getErrorMessage(e, `Could not delete ${users ? 'user' : 'analysis'}.`)) }
    finally { setDeleting(false) }
  }
  const blocked = busy || deleting
  const columns = users ? ['User','Role','Analyses','Joined','Actions'] : ['File','User','Risk','AI','Date','Actions']
  return <div className="page-container admin-data-page">
    <Link to="/admin" className="back-link">&larr; Dashboard</Link>
    <PageIntro eyebrow="Administration" title={users ? 'Users' : 'All analyses'} description={users ? 'Manage accounts, roles and access in one place.' : 'Find and review document analyses across Plainsight.'}><button className="btn btn--ghost btn--sm" disabled={blocked} onClick={() => setReload(n => n + 1)}>{busy ? 'Refreshing...' : 'Refresh'}</button></PageIntro>
    <form className="admin-data-filters" onSubmit={filter}>
      <label className="admin-data-search"><span className="admin-data-sr">{users ? 'Search users' : 'Search analyses'}</span><input className="input" maxLength={200} value={search} onChange={e => setSearch(e.target.value)} placeholder={users ? 'Search by name, username or email...' : 'Search by filename...'} /></label>
      {!users && <select className="input" aria-label="Risk level" value={risk} onChange={e => setRisk(e.target.value)}><option value="">All risk levels</option>{['high','medium','low','ok'].map(value => <option key={value} value={value}>{value === 'ok' ? 'Looks OK' : value.charAt(0).toUpperCase() + value.slice(1)}</option>)}</select>}
      <button type="submit" className="btn btn--primary" disabled={blocked}>{users ? 'Search' : 'Filter'}</button>
      {(appliedSearch || appliedRisk || search || risk) && <button type="button" className="btn btn--ghost" disabled={blocked} onClick={() => {setSearch('');setRisk('');go(1,'','');setReload(n=>n+1)}}>Clear</button>}
    </form>
    {error && <p role="alert" className="alert alert--error">{error}</p>}
    <p className="admin-data-count" role="status">{busy ? 'Loading...' : data ? `${data.total} ${users ? 'user' : 'analysis'}${data.total === 1 ? '' : users ? 's' : ' records'}` : ''}</p>
    <div className="card admin-data-table" aria-busy={busy}>
      <table><thead><tr>{columns.map(title => <th key={title} scope="col">{title}</th>)}</tr></thead><tbody>
        {data?.items.map(row => <tr key={row.id}>{users ? <>
          <td><div className="admin-data-user"><div className="navbar__avatar">{row.avatar ? <img src={assetUrl(row.avatar)} alt="" /> : (row.name || '?').slice(0,2).toUpperCase()}</div><div><strong>{row.name}</strong>{row.is_admin && <> <span className="ai-badge">Admin</span></>}{row.username && <small>@{row.username}</small>}<small>{row.email}</small></div></div></td>
          <td>{row.role || '\u2014'}</td><td>{row.analyses_count}</td><td className="admin-data-date">{date(row.created_at)}</td>
          <td><div className="admin-data-actions"><Link className="btn btn--ghost btn--sm" to={`/admin/users/${row.id}/edit`}>Edit</Link><button className="btn btn--danger-ghost btn--sm" disabled={blocked} onClick={() => remove(row.id)}>Delete</button></div></td>
        </> : <>
          <td className="admin-data-file">{row.file_name}</td><td>{row.user_name || '\u2014'}</td>
          <td><span className="risk-badge" style={{color:row.risk_color.text,background:row.risk_color.bg,borderColor:row.risk_color.border}}>{row.risk_label}</span></td>
          <td>{row.ai_powered ? <span className="ai-badge">&#10022; AI</span> : <span className="admin-data-count">Built-in</span>}</td><td className="admin-data-date">{date(row.created_at)}</td>
          <td><div className="admin-data-actions"><Link className="btn btn--ghost btn--sm" to={`/admin/analyses/${row.id}`}>View</Link><button className="btn btn--danger-ghost btn--sm" disabled={blocked} onClick={() => remove(row.id)}>Delete</button></div></td>
        </>}</tr>)}
        {!busy && data?.items.length === 0 && <tr><td colSpan={columns.length}>No matching {users ? 'users' : 'analyses'} found.</td></tr>}
      </tbody></table>
    </div>
    <div className="admin-data-pagination"><button className="btn btn--ghost btn--sm" disabled={blocked || page<=1} onClick={() => go(page-1)}>Previous</button><span>Page {data?.page || page} of {data?.pages || 1} &middot; {data?.total || 0} {users ? 'users' : 'analyses'}</span><button className="btn btn--ghost btn--sm" disabled={blocked || !data || page>=data.pages} onClick={() => go(page+1)}>Next</button></div>
  </div>
}
