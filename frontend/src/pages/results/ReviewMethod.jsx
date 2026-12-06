/** How the review was checked: AI pass or wording checks, OCR confidence and limitations. */
export default function ReviewMethod({ review }) {
  return (
    <section className="card review-method" aria-label="Review coverage">
      <h2>How this review was checked</h2>
      <p>
        {review.context_check === 'ai_checked'
          ? 'Candidate findings were checked in a second AI pass against the full extracted agreement, including its exceptions. Text matches and scores were checked by Plainsight.'
          : 'This report uses explicit wording checks. Contextual AI review was unavailable; review the full agreement manually.'}
      </p>
      <p className="form-hint">
        Text matching and a second AI pass can reduce mistakes, but neither establishes legal accuracy or completeness.
      </p>
      {review.extraction?.ocr_pages > 0 && (
        <details>
          <summary>
            How clearly the scan was read · {review.extraction.ocr_pages} scanned page
            {review.extraction.ocr_pages === 1 ? '' : 's'}
          </summary>
          <ul>
            {review.extraction.pages
              .filter(page => page.method === 'ocr')
              .map(page => (
                <li key={page.number}>
                  Page {page.number}: {page.ocr_confidence ?? 'unknown'}/100 recognition confidence
                </li>
              ))}
          </ul>
          <p className="form-hint">
            This measures how clearly the text was read from the scan, not legal accuracy. Check the text against your scan.
          </p>
        </details>
      )}
      {[...(review.extraction?.warnings || []), ...(review.limitations || [])].length > 0 && (
        <ul>
          {[...(review.extraction?.warnings || []), ...(review.limitations || [])].map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
