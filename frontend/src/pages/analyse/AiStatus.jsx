/** Whether the AI review is available right now. */
export default function AiStatus({ aiStatus }) {
  return (
    <>
      {aiStatus === 'checking' && (
        <p className="page-sub" role="status">
          Checking AI availability...
        </p>
      )}
      {aiStatus === 'configured' && (
        <div className="success-banner" role="status">
          AI online &middot; Ready to analyse your document
        </div>
      )}
      {aiStatus === 'unconfigured' && (
        <p className="page-sub" role="status">
          Gemini review is unavailable. Contact the site administrator.
        </p>
      )}
      {aiStatus === 'unavailable' && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: 12,
            border: '1px solid var(--border)',
            background: 'var(--warn-bg)',
            color: 'var(--ink)',
          }}
        >
          Gemini may be temporarily unavailable. You can try again.
        </div>
      )}
      {aiStatus === 'unknown' && (
        <p className="page-sub" role="status">
          Gemini availability could not be verified. You can still try to run a review.
        </p>
      )}
      {aiStatus === 'offline' && (
        <div className="alert alert--error" role="alert">
          Cannot reach the server. Please try again.
        </div>
      )}
    </>
  )
}
