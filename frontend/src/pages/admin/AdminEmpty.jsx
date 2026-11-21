import './AdminEmpty.css'

/** The empty state for admin tables: what is missing and what to try next. */
export default function AdminEmpty({ what, searching }) {
  return (
    <div className="admin-empty" role="status">
      <span className="admin-empty__icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <path d="M9 13h6" />
        </svg>
      </span>
      <strong>No {what} found</strong>
      <span>{searching ? 'Try a different name, username or email.' : `New ${what} will show up here.`}</span>
    </div>
  )
}
