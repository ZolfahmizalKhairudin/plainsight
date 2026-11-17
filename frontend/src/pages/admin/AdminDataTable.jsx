import { SkeletonTableRows } from '../../components/LoadingSkeleton'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageIntro from '../../components/PageIntro'
import api, { assetUrl, getErrorMessage } from '../../services/api'
import { confirmDialog } from '../../services/dialogs'
import './AdminDataTable.css'

const date = value => value ? new Date(value).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric',
}) : '—'
const columns = ['User', 'Role', 'Analyses', 'Joined', 'Actions']

/** Account management only. Private documents use their own censored list. */
export function Users() {
  const [params, setParams] = useSearchParams()
  const appliedSearch = params.get('search') || ''
  const rawPage = Number(params.get('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const [search, setSearch] = useState(appliedSearch)
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => { setSearch(appliedSearch) }, [appliedSearch])
  useEffect(() => {
    const request = new AbortController()
    setBusy(true)
    setError('')
    api.get('/admin/paged/users', {
      params: { search: appliedSearch, page }, signal: request.signal,
    }).then(({ data: result }) => {
      if (request.signal.aborted) return
      setData(result)
      if (result.page !== page) {
        setParams({ ...(appliedSearch ? { search: appliedSearch } : {}), page: String(result.page) }, { replace: true })
      }
    }).catch(err => {
      if (!request.signal.aborted) setError(getErrorMessage(err, 'Could not load users.'))
    }).finally(() => { if (!request.signal.aborted) setBusy(false) })
    return () => request.abort()
  }, [appliedSearch, page, reload, setParams])

  function go(nextPage, nextSearch = appliedSearch) {
    setParams({ ...(nextSearch ? { search: nextSearch } : {}), page: String(nextPage) })
  }

  async function remove(id) {
    if (deleting || !await confirmDialog('Permanently delete this user account and its associated records?')) return
    setDeleting(true)
    setError('')
    try {
      await api.delete(`/admin/users/${id}`)
      setReload(value => value + 1)
    } catch (err) { setError(getErrorMessage(err, 'Could not delete user.')) }
    finally { setDeleting(false) }
  }

  const blocked = busy || deleting
  return <div className="page-container admin-data-page">
    <Link to="/admin" className="back-link">← Dashboard</Link>
    <PageIntro eyebrow="Administration" title="Users" description="Manage accounts, roles and access in one place.">
      <button className="btn btn--ghost btn--sm" disabled={blocked} onClick={() => setReload(value => value + 1)}>{busy ? 'Refreshing…' : 'Refresh'}</button>
    </PageIntro>
    <form className="admin-data-filters" onSubmit={event => { event.preventDefault(); go(1, search.trim()); setReload(value => value + 1) }}>
      <label className="admin-data-search">
        <span className="admin-data-sr">Search users</span>
        <input className="input" maxLength={200} value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by name, username or email…" />
      </label>
      <button type="submit" className="btn btn--primary" disabled={blocked}>Search</button>
      {(appliedSearch || search) && <button type="button" className="btn btn--ghost" disabled={blocked} onClick={() => { setSearch(''); go(1, ''); setReload(value => value + 1) }}>Clear</button>}
    </form>
    {error && <p role="alert" className="alert alert--error">{error}</p>}
    <p className="admin-data-count" role="status">{busy ? 'Loading users…' : data ? `${data.total} user${data.total === 1 ? '' : 's'}` : ''}</p>
    <div className="card admin-data-table" aria-busy={busy}>
      <table>
        <thead><tr>{columns.map(title => <th key={title} scope="col">{title}</th>)}</tr></thead>
        <tbody>
          {busy && !data?.items.length && <SkeletonTableRows columns={columns.length} />}
          {data?.items.map(row => <tr key={row.id}>
            <td><div className="admin-data-user">
              <div className="navbar__avatar">{row.avatar ? <img src={assetUrl(row.avatar)} alt="" /> : (row.name || '?').slice(0, 2).toUpperCase()}</div>
              <div><strong>{row.name}</strong>{row.is_admin && <> <span className="ai-badge">Admin</span></>}{row.username && <small>@{row.username}</small>}<small>{row.email}</small></div>
            </div></td>
            <td>{row.role || '—'}</td>
            <td>{row.analyses_count}</td>
            <td className="admin-data-date">{date(row.created_at)}</td>
            <td><div className="admin-data-actions">
              <Link className="btn btn--ghost btn--sm" to={`/admin/users/${row.id}/edit`}>Edit</Link>
              <button className="btn btn--danger-ghost btn--sm" disabled={blocked} onClick={() => remove(row.id)}>Delete</button>
            </div></td>
          </tr>)}
          {!busy && data?.items.length === 0 && <tr><td colSpan={columns.length}>No matching users found.</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="admin-data-pagination">
      <button className="btn btn--ghost btn--sm" disabled={blocked || page <= 1} onClick={() => go(page - 1)}>Previous</button>
      <span>Page {data?.page || page} of {data?.pages || 1} · {data?.total || 0} users</span>
      <button className="btn btn--ghost btn--sm" disabled={blocked || !data || page >= data.pages} onClick={() => go(page + 1)}>Next</button>
    </div>
  </div>
}
