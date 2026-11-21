import PressButton, { PressLink } from '../../components/PressButton'
import { GlassSearch } from '../../components/GlassControls'
import { SkeletonTableRows } from '../../components/LoadingSkeleton'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageIntro from '../../components/PageIntro'
import api, { assetUrl, getErrorMessage } from '../../services/api'
import { confirmDialog } from '../../services/dialogs'
import './AdminDataTable.css'
import { notify } from '../../services/notify'
import AdminEmpty from './AdminEmpty'

const date = value =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—'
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

  useEffect(() => {
    setSearch(appliedSearch)
  }, [appliedSearch])
  useEffect(() => {
    const request = new AbortController()
    setBusy(true)
    setError('')
    api
      .get('/admin/paged/users', {
        params: { search: appliedSearch, page },
        signal: request.signal,
      })
      .then(({ data: result }) => {
        if (request.signal.aborted) return
        setData(result)
        if (result.page !== page) {
          setParams(
            { ...(appliedSearch ? { search: appliedSearch } : {}), page: String(result.page) },
            { replace: true }
          )
        }
      })
      .catch(err => {
        if (!request.signal.aborted) setError(getErrorMessage(err, 'Could not load users.'))
      })
      .finally(() => {
        if (!request.signal.aborted) setBusy(false)
      })
    return () => request.abort()
  }, [appliedSearch, page, reload, setParams])

  function go(nextPage, nextSearch = appliedSearch) {
    setParams({ ...(nextSearch ? { search: nextSearch } : {}), page: String(nextPage) })
  }

  async function remove(id) {
    if (
      deleting ||
      !(await confirmDialog(
        'Permanently delete this account and everything tied to it: analyses and their source text, chats, saved drafts and versions, edited documents, profile photos and pending email codes. This cannot be undone.'
      ))
    )
      return
    setDeleting(true)
    setError('')
    try {
      await api.delete(`/admin/users/${id}`)
      notify('Account deleted, with everything tied to it.')
      setReload(value => value + 1)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete user.'))
    } finally {
      setDeleting(false)
    }
  }

  const blocked = busy || deleting
  return (
    <div className="page-container admin-data-page">
      <PageIntro eyebrow="Administration" title="Users" description="Manage accounts, roles and access in one place.">
        <PressButton
          className="btn btn--ghost btn--sm"
          disabled={blocked}
          onClick={() => setReload(value => value + 1)}
        >
          {busy ? 'Refreshing…' : 'Refresh'}
        </PressButton>
      </PageIntro>
      <form
        className="admin-data-filters"
        onSubmit={event => {
          event.preventDefault()
          go(1, search.trim())
          setReload(value => value + 1)
        }}
      >
        <GlassSearch
          className="admin-data-search"
          aria-label="Search users"
          maxLength={200}
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search by name, username or email…"
        />
        <PressButton type="submit" className="btn btn--primary" disabled={blocked}>
          Search
        </PressButton>
        {(appliedSearch || search) && (
          <PressButton
            type="button"
            className="btn btn--ghost"
            disabled={blocked}
            onClick={() => {
              setSearch('')
              go(1, '')
              setReload(value => value + 1)
            }}
          >
            Clear
          </PressButton>
        )}
      </form>
      {error && (
        <p role="alert" className="alert alert--error">
          {error}
        </p>
      )}
      <p className="admin-data-count" role="status">
        {busy ? 'Loading users…' : data ? `${data.total} user${data.total === 1 ? '' : 's'}` : ''}
      </p>
      <div className="card admin-data-panel">
        <div className="admin-data-table" aria-busy={busy}>
          <table>
            <thead>
              <tr>
                {columns.map(title => (
                  <th key={title} scope="col">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {busy && !data?.items.length && <SkeletonTableRows columns={columns.length} />}
              {data?.items.map(row => (
                <tr key={row.id}>
                  <td>
                    <div className="admin-data-user" data-admin={row.is_admin ? '' : undefined}>
                      <div className="navbar__avatar">
                        {row.avatar ? (
                          <img src={assetUrl(row.avatar)} alt="" />
                        ) : (
                          (row.name || '?').slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <strong>{row.name}</strong>
                        {row.is_admin && (
                          <>
                            {' '}
                            <span className="admin-role-badge">
                              <svg
                                viewBox="0 0 24 24"
                                width="12"
                                height="12"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z" />
                              </svg>
                              Admin
                            </span>
                          </>
                        )}
                        {row.username && <small>@{row.username}</small>}
                        <small>{row.email}</small>
                      </div>
                    </div>
                  </td>
                  <td>{row.role || '—'}</td>
                  <td>{row.analyses_count}</td>
                  <td className="admin-data-date">{date(row.created_at)}</td>
                  <td>
                    <div className="admin-data-actions">
                      <PressLink className="btn btn--ghost btn--sm" to={`/admin/users/${row.id}/edit`}>
                        Edit
                      </PressLink>
                      <PressButton
                        className="btn btn--danger-ghost btn--sm"
                        disabled={blocked}
                        onClick={() => remove(row.id)}
                      >
                        Delete
                      </PressButton>
                    </div>
                  </td>
                </tr>
              ))}
              {!busy && data?.items.length === 0 && (
                <tr>
                  <td className="admin-empty-cell" colSpan={columns.length}>
                    <AdminEmpty what="users" searching={!!appliedSearch} />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="admin-data-pagination">
          <PressButton className="btn btn--ghost btn--sm" disabled={blocked || page <= 1} onClick={() => go(page - 1)}>
            Previous
          </PressButton>
          <span>
            Page {data?.page || page} of {data?.pages || 1} · {data?.total || 0} users
          </span>
          <PressButton
            className="btn btn--ghost btn--sm"
            disabled={blocked || !data || page >= data.pages}
            onClick={() => go(page + 1)}
          >
            Next
          </PressButton>
        </div>
      </div>
    </div>
  )
}
