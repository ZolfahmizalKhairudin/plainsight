import PressButton from '../../components/PressButton'
import { GlassSearch } from '../../components/GlassControls'
import { SkeletonStatus, SkeletonTableRows } from '../../components/LoadingSkeleton'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageIntro from '../../components/PageIntro'
import api, { getErrorMessage } from '../../services/api'
import { confirmDialog } from '../../services/dialogs'
import './AdminPages.css'
import { notify } from '../../services/notify'
import AdminEmpty from './AdminEmpty'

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
    try {
      await api.delete(
        agreements
          ? `/admin/agreements/${row.id}/delete`
          : documents
            ? `/admin/documents/${row.id}`
            : `/admin/analyses/${row.id}`
      )
      notify(`Private ${label} #${row.id} deleted.`)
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
      {error && (
        <p role="alert" className="alert alert--error">
          {error}
        </p>
      )}
      {loading && <SkeletonStatus>Loading documents…</SkeletonStatus>}
      {(data || loading) && (
        <div className="card admin-data-panel">
          <div className="private-docs">
            <table className="private-docs__table" aria-busy={loading}>
              <thead>
                <tr>
                  {['ID', 'Document', 'Owner', agreements || documents ? 'Last saved' : 'Created', 'Actions'].map(
                    label => (
                      <th key={label}>{label}</th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {loading && <SkeletonTableRows columns={5} />}
                {data?.items.map(row => (
                  <tr key={row.id}>
                    <td>#{row.id}</td>
                    <td className="private-docs__muted">
                      <span aria-label="Document title hidden">Private document</span>
                    </td>
                    <td>{agreements ? row.owner_name : row.user_name}</td>
                    <td>
                      {row.updated_at || row.created_at
                        ? new Date(row.updated_at || row.created_at).toLocaleDateString('en-GB')
                        : '—'}
                    </td>
                    <td>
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
            {data?.items.length === 0 && (
              <AdminEmpty what={agreements ? 'saved agreements' : documents ? 'documents' : 'analyses'} searching={!!search} />
            )}
          </div>
          {data && (
            <div className="private-docs__pager">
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
      )}
    </div>
  )
}
