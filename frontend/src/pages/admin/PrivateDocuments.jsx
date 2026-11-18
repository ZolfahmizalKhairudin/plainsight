import PressButton from '../../components/PressButton'
import { GlassSearch } from '../../components/GlassControls'
import { SkeletonStatus, SkeletonTableRows } from '../../components/LoadingSkeleton'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageIntro from '../../components/PageIntro'
import api, { getErrorMessage } from '../../services/api'
import { confirmDialog } from '../../services/dialogs'

export default function PrivateDocuments({ kind }) {
  const agreements = kind === 'agreements'
  const documents = kind === 'documents'
  const [params, setParams] = useSearchParams()
  const search = params.get('search') || ''
  const parsedPage = Number(params.get('page'))
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1
  const [input, setInput] = useState(search)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setInput(search)
  }, [search])
  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError('')
    const endpoint = agreements
      ? '/admin/agreements-search'
      : documents
        ? '/admin/paged/documents'
        : '/admin/paged/analyses'
    api
      .get(endpoint, { params: { search, page }, signal: controller.signal })
      .then(({ data: result }) => {
        if (controller.signal.aborted) return
        setData(result)
        if (result.page !== page)
          setParams({ ...(search ? { search } : {}), page: String(result.page) }, { replace: true })
      })
      .catch(err => {
        if (!controller.signal.aborted) setError(getErrorMessage(err, 'Could not load documents.'))
      })
    return () => controller.abort()
  }, [agreements, documents, search, page, reload, setParams])

  async function remove(row) {
    if (busy) return
    const label = agreements ? 'draft' : documents ? 'document' : 'analysis'
    const owner = agreements ? row.owner_name : row.user_name
    if (
      !(await confirmDialog(
        `Permanently delete private ${label} #${row.id} belonging to ${owner}? This cannot be undone.`
      ))
    )
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await api.delete(
        agreements
          ? `/admin/agreements/${row.id}/delete`
          : documents
            ? `/admin/documents/${row.id}`
            : `/admin/analyses/${row.id}`
      )
      setNotice(`Private ${label} #${row.id} deleted.`)
      setReload(value => value + 1)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not delete document.'))
    } finally {
      setBusy(false)
    }
  }

  const loading = !data && !error
  return (
    <div className="page-container">
      <Link to="/admin" className="back-link">
        ← Admin dashboard
      </Link>
      <PageIntro
        eyebrow="Administration · Private documents"
        title={agreements ? 'Saved agreements' : documents ? 'Documents' : 'Analyses'}
        description="Titles and contents are private. Use the document ID and owner to identify a record for deletion."
      >
        <PressButton className="btn btn--ghost btn--sm" disabled={busy} onClick={() => setReload(value => value + 1)}>
          Refresh
        </PressButton>
      </PageIntro>
      <form
        className="input-row"
        onSubmit={event => {
          event.preventDefault()
          setParams({ ...(input.trim() ? { search: input.trim() } : {}), page: '1' })
        }}
      >
        <GlassSearch
          aria-label="Search by owner"
          placeholder="Search owner name, username or email…"
          maxLength={200}
          value={input}
          disabled={busy}
          onChange={event => setInput(event.target.value)}
        />
        <PressButton type="submit" className="btn btn--primary" disabled={busy}>
          Search
        </PressButton>
        {(input || search) && (
          <PressButton
            type="button"
            className="btn btn--ghost"
            disabled={busy}
            onClick={() => {
              setInput('')
              setParams({ page: '1' })
            }}
          >
            Clear
          </PressButton>
        )}
      </form>
      {notice && (
        <p role="status" className="alert">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="alert alert--error">
          {error}
        </p>
      )}
      {loading && <SkeletonStatus>Loading documents…</SkeletonStatus>}
      {(data || loading) && (
        <div className="card" style={{ overflowX: 'auto' }}>
          <table aria-busy={loading} style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
            <thead>
              <tr>
                {['ID', 'Document', 'Owner', agreements || documents ? 'Last saved' : 'Created', 'Actions'].map(
                  label => (
                    <th key={label} style={{ padding: '12px', borderBottom: '1px solid var(--border)' }}>
                      {label}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {loading && <SkeletonTableRows columns={5} />}
              {data?.items.map(row => (
                <tr key={row.id}>
                  <td style={{ padding: '12px' }}>#{row.id}</td>
                  <td style={{ padding: '12px', color: 'var(--ink-3)' }}>
                    <span aria-label="Document title hidden">Private document</span>
                  </td>
                  <td style={{ padding: '12px' }}>{agreements ? row.owner_name : row.user_name}</td>
                  <td style={{ padding: '12px' }}>
                    {row.updated_at || row.created_at
                      ? new Date(row.updated_at || row.created_at).toLocaleDateString('en-GB')
                      : '—'}
                  </td>
                  <td style={{ padding: '12px' }}>
                    <PressButton
                      className="btn btn--danger-ghost btn--sm"
                      disabled={busy}
                      aria-label={`Delete private ${agreements ? 'draft' : documents ? 'document' : 'analysis'} ${row.id}`}
                      onClick={() => remove(row)}
                    >
                      Delete
                    </PressButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data?.items.length === 0 && <p style={{ marginBlockStart: '16px' }}>No documents found.</p>}
        </div>
      )}
      {data && (
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', marginTop: '20px' }}>
          <PressButton
            className="btn btn--ghost btn--sm"
            disabled={busy || page <= 1}
            onClick={() => setParams({ ...(search ? { search } : {}), page: String(page - 1) })}
          >
            Previous
          </PressButton>
          <span>
            Page {data.page} of {data.pages || Math.max(1, Math.ceil(data.total / data.page_size))} · {data.total}{' '}
            documents
          </span>
          <PressButton
            className="btn btn--ghost btn--sm"
            disabled={busy || page * data.page_size >= data.total}
            onClick={() => setParams({ ...(search ? { search } : {}), page: String(page + 1) })}
          >
            Next
          </PressButton>
        </div>
      )}
    </div>
  )
}
