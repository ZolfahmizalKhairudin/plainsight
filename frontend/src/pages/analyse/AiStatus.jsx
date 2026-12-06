/** Whether the AI review is available right now. */
export default function AiStatus({ aiStatus }) {
  return (
    <>
      {aiStatus === 'checking' && (
        <div className="success-banner ai-status--checking" role="status">
          <span className="ps-shimmer">Checking AI availability...</span>
        </div>
      )}
      {aiStatus === 'configured' && (
        <div className="success-banner" role="status">
          AI online &middot; Ready to analyse your document
        </div>
      )}
      {aiStatus === 'unconfigured' && (
        <p className="page-sub" role="status">
          AI review isn’t available right now. Please try again later.
        </p>
      )}
      {aiStatus === 'unavailable' && (
        <div className="ai-status-warning" role="status">
          AI review may be busy right now. You can still try.
        </div>
      )}
      {aiStatus === 'unknown' && (
        <p className="page-sub" role="status">
          We couldn’t check whether AI review is ready. You can still try to run a review.
        </p>
      )}
      {aiStatus === 'offline' && (
        <div className="alert alert--error" role="alert">
          We couldn’t connect to Plainsight. Check your internet connection and try again.
        </div>
      )}
    </>
  )
}
