// Opening the app should not wait on a round trip to the server just to learn who is signed in.
// A stored user is shown straight away when the stored token still has time left and belongs to
// that user; the server confirms the session in the background and signs out on a 401.
const MARGIN_SECONDS = 60

function claims(token) {
  const payload = token?.split('.')[1]
  if (!payload) return null
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=')
  return JSON.parse(atob(base64))
}

export function cachedSession(token, storedUser, now = Date.now() / 1000) {
  try {
    const claim = claims(token)
    const user = storedUser ? JSON.parse(storedUser) : null
    if (!claim || !user || typeof user !== 'object' || user.id == null) return null
    if (!(claim.exp > now + MARGIN_SECONDS)) return null
    if (claim.session_exp != null && !(claim.session_exp > now + MARGIN_SECONDS)) return null
    if (claim.sub != null && String(claim.sub) !== String(user.id)) return null
    return user
  } catch {
    return null
  }
}
