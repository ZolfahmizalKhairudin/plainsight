import './AdminEmpty.css'
import Icon from '../../components/Icon'

/** The empty state for admin tables: what is missing and what to try next. */
export default function AdminEmpty({ what, searching }) {
  return (
    <div className="admin-empty" role="status">
      <span className="admin-empty__icon" aria-hidden="true">
        <Icon name="folder" size={22} />
      </span>
      <strong>No {what} found</strong>
      <span>{searching ? 'Try a different name, username or email.' : `New ${what} will show up here.`}</span>
    </div>
  )
}
