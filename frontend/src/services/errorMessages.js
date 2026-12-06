// What a person sees when a request fails. No server, backend or setup details.

/** When a request never got an answer: offline, slow, or Plainsight could not be reached. */
export function connectionMessage(timedOut = false) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    return 'You’re offline. Check your internet connection and try again.'
  if (timedOut) return 'This is taking longer than usual. Check your internet connection and try again.'
  return 'We couldn’t connect to Plainsight. Check your internet connection and try again.'
}

export const TROUBLE = 'Plainsight is having trouble right now. Please try again in a moment.'

// "body.start_date" -> "Start date"
const fieldName = loc =>
  String(loc?.filter(part => part !== 'body' && typeof part === 'string').at(-1) || '')
    .replace(/_/g, ' ')
    .replace(/^\w/, c => c.toUpperCase())

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail))
    return detail
      .map(item => {
        const field = fieldName(item.loc)
        const message = String(item.msg || 'Invalid value').replace(/^Value error,\s*/i, '')
        return `${field ? `${field}: ` : ''}${message}`
      })
      .join('; ')
  if (!error.response && error.request) return connectionMessage(error.code === 'ECONNABORTED')
  if (error.response?.status >= 500) return TROUBLE
  return fallback
}
