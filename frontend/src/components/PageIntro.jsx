// Pages may still pass an eyebrow; the heading stands alone, so it is not drawn.
export default function PageIntro({ eyebrow, title, description, children, className = '' }) {
  return (
    <header className={`page-header refresh-page-header ${className}`}>
      <div className="refresh-page-header__copy">
        <h1 className="page-title">{title}</h1>
        {description && <p className="refresh-page-description">{description}</p>}
      </div>
      {children && <div className="refresh-page-header__actions">{children}</div>}
    </header>
  )
}
