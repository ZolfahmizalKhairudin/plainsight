import { confirmDialog as psConfirmDialog } from '../../services/dialogs'
import AdminAgreementEditor from './AdminAgreementEditor'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import api, { getErrorMessage } from '../../services/api'
import './SavedAgreements.css'

const heading = text => text.replace(/^\s*\d+(?:\.\d+)*[.)]?\s+/, '')
const date = value => value ? new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
const LABELS = { agreement_type: 'Agreement type', custom_type: 'Custom type', language: 'Language', jurisdiction: 'Country / state', party_one: 'First party', party_two: 'Second party', start_date: 'Start date', purpose: 'Purpose', payment: 'Payment terms', duration: 'Duration', special_terms: 'Other requirements' }

export default function SavedAgreements() {
  const { id } = useParams()
  return <SavedAgreementView key={id || "list"} />
}

function SavedAgreementView() {
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editDirty, setEditDirty] = useState(false)
  const [notice, setNotice] = useState('')
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const search = params.get('search') || ''
  const [searchInput, setSearchInput] = useState(search)
  useEffect(() => { setSearchInput(search) }, [search])
  const rawPage = Number(params.get('page'))
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const [reload, setReload] = useState(0)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setData(null); setError('')
    api.get(id ? `/admin/agreements/${id}` : `/admin/agreements-search?page=${page}&search=${encodeURIComponent(search)}`, { signal: controller.signal })
      .then(response => { if (!controller.signal.aborted) {
          setData(response.data)
          if (!id && response.data.page !== page) {
            const next = {page:String(response.data.page)}
            if (search) next.search = search
            setParams(next, {replace:true})
          }
        } })
      .catch(e => { if (!controller.signal.aborted) setError(getErrorMessage(e, 'Could not load saved agreements.')) })
    return () => controller.abort()
  }, [id, page, reload, search])

  async function deleteAgreement(draftId = id) {
    if (!draftId || editing || deleting) return
    if (!await psConfirmDialog('Permanently delete this agreement from the owner account? This cannot be undone.')) return
    setDeleting(true)
    setError('')
    try {
      await api.delete(`/admin/agreements/${draftId}/delete`)
      if (id) {
        navigate(`/admin/agreements?page=${page}&search=${encodeURIComponent(search)}`, { replace: true })
      } else {
        setReload(value => value + 1)
      }
    } catch (error) {
      setError(getErrorMessage(error, 'Could not delete agreement.'))
    } finally {
      setDeleting(false)
    }
  }

  return <div className="page-container admin-agreements" onClickCapture={async event => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (editing && editDirty && event.target.closest('a[href]')) {
        event.preventDefault(); event.stopPropagation()
        if (link && await psConfirmDialog('Leave and discard unsaved agreement changes?')) {
          const href = link.getAttribute('href')
          if (href.startsWith('/')) navigate(href)
          else window.location.assign(href)
        }
      }
    }}>
    <Link to={id ? `/admin/agreements?page=${page}&search=${encodeURIComponent(search)}` : '/admin'} className="back-link">← {id ? 'Saved agreements' : 'Admin dashboard'}</Link>
    {notice && <p role="status" className="agreement-notice">{notice}</p>}
    <div className="page-header"><div><h1 className="page-title">{id ? 'Agreement draft' : 'Saved agreements'}</h1></div><div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
      {id && data && !editing && <button className="btn btn--primary btn--sm" disabled={deleting} onClick={() => {setEditing(true);setNotice('')}}>Edit agreement</button>}
      {id && data && !editing && <button type="button" className="btn btn--danger-ghost btn--sm" disabled={deleting} onClick={() => deleteAgreement(id)}>{deleting ? 'Deleting...' : 'Delete agreement'}</button>}
      <button className="btn btn--ghost btn--sm" disabled={editing || deleting} onClick={() => setReload(n => n + 1)}>Refresh</button></div></div>
    {!id && <form onSubmit={event => {
      event.preventDefault()
      const next = {page:'1'}
      if (searchInput.trim()) next.search = searchInput.trim()
      setParams(next)
      setReload(n => n + 1)
    }} style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
      <input className="input" aria-label="Search saved agreements" maxLength={200} style={{flex:'1 1 240px',minWidth:0}} value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Search by agreement title, owner, username or email..." />
      <button type="submit" className="btn btn--primary" disabled={deleting}>Search</button>
      {(search || searchInput) && <button type="button" className="btn btn--ghost" disabled={deleting} onClick={() => {setSearchInput('');setParams({page:'1'});setReload(n => n + 1)}}>Clear</button>}
    </form>}
    {error && <div className="alert alert--error" role="alert">{error}</div>}
    {!error && !data && <p role="status">Loading saved agreements…</p>}
    {!id && data && <>
      <p className="admin-agreements__intro">{data.total} saved agreement{data.total === 1 ? '' : 's'}</p>
      {data.items.length === 0 ? <div className="card admin-agreements__empty"><h2>No saved agreements on this page</h2><p>Generated drafts appear here only after the user clicks Save draft.</p></div> :
        <div className="card admin-agreements__table"><table><thead><tr>{['Agreement', 'Owner', 'Type', 'Last saved', 'Actions'].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{data.items.map(item => <tr key={item.id}>
          <td className="admin-agreements__title">{item.title}</td><td>{item.owner_name}<small>{item.owner_email}</small></td><td>{item.agreement_type}</td><td className="admin-agreements__date">{date(item.updated_at)}</td><td><div style={{display:'flex',justifyContent:'center',alignItems:'center',gap:8,flexWrap:'nowrap'}}>
            <Link className="btn btn--ghost btn--sm" to={`/admin/agreements/${item.id}?page=${page}&search=${encodeURIComponent(search)}`}>View</Link>
            <button type="button" className="btn btn--danger-ghost btn--sm" disabled={deleting} onClick={() => deleteAgreement(item.id)}>Delete</button>
          </div></td>
        </tr>)}</tbody></table></div>}
      <div className="admin-agreements__pagination"><button className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => setParams({ ...(search ? {search} : {}), page: String(page - 1) })}>Previous</button><span>
  Page {page} of {Math.max(1, Math.ceil(data.total / data.page_size))}
  {' · '}
  {data.total} {data.total === 1 ? 'draft' : 'drafts'}
</span><button className="btn btn--ghost btn--sm" disabled={page * data.page_size >= data.total} onClick={() => setParams({ ...(search ? {search} : {}), page: String(page + 1) })}>Next</button></div>
    </>}
    {id && data && <>
      <div className="card admin-agreements__owner"><strong>{data.owner_name}</strong><span>{data.owner_email}</span><span>Last saved: {date(data.updated_at)}</span></div>
      {editing && <AdminAgreementEditor id={id} onDirty={setEditDirty} onCancel={() => setEditing(false)} onSaved={() => {setEditing(false);setNotice('Agreement updated. The owner will see these changes.');setReload(n => n + 1)}} />}
      {!editing && <>
      <details className="card admin-agreements__brief"><summary>User’s agreement details</summary><dl>{Object.entries(data.brief).filter(([key, value]) => LABELS[key] && value).map(([key, value]) => <div key={key}><dt>{LABELS[key]}</dt><dd>{String(value)}</dd></div>)}</dl></details>
      <article className="card admin-agreements__document"><span className="admin-agreements__tag">DRAFT · FOR REVIEW</span><h2>{data.document.title}</h2>{data.document.sections.map((section, index) => <section key={index}><h3>{index + 1}. {heading(section.heading)}</h3><p>{section.body}</p></section>)}</article>
      {data.document.missing_details?.length > 0 && <section className="card admin-agreements__notes"><h2>Details flagged during generation</h2><ul>{data.document.missing_details.map((item, i) => <li key={i}>{item}</li>)}</ul></section>}
      {data.document.suggestions?.length > 0 && <section className="card admin-agreements__notes"><h2>Saved AI suggestions</h2>{data.document.suggestions.map((item, i) => <div key={i}><h3>{item.title}</h3><p>{item.reason}</p>{item.proposed_clause && <blockquote>{item.proposed_clause}</blockquote>}</div>)}</section>}
      </>}
    </>}
  </div>
}
