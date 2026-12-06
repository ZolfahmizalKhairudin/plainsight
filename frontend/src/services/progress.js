import api, { TROUBLE, connectionMessage, getErrorMessage } from './api'

// Fetch supports incremental NDJSON in browsers; Axios' JSON adapter buffers it.
export async function streamRequest(path, body, { signal, onStage } = {}) {
  const token = localStorage.getItem('token')
  const form = body instanceof FormData
  let response
  try {
    response = await fetch(`${api.defaults.baseURL}${path}`, {
      method: 'POST',
      signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(!form ? { 'Content-Type': 'application/json' } : {}),
      },
      body: form ? body : JSON.stringify(body),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error(`${connectionMessage()} Your input is kept.`)
  }
  if (!response.ok) {
    let data = {}
    try {
      data = await response.json()
    } catch {
      /* non-JSON gateway response */
    }
    if (response.status === 401 && token && localStorage.getItem('token') === token) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.dispatchEvent(new Event('auth:expired'))
    }
    throw new Error(getErrorMessage({ response: { data } }, response.status >= 500 ? TROUBLE : 'Something went wrong. Please try again.'))
  }
  if (!response.body) throw new Error('This browser cannot read live progress. Update your browser and retry.')
  const reader = response.body.getReader(),
    decoder = new TextDecoder()
  let buffer = '',
    complete = null
  const consume = line => {
    if (!line.trim()) return
    const event = JSON.parse(line)
    if (event.type === 'error') throw new Error(event.message)
    if (event.type === 'stage') onStage?.(event)
    if (event.type === 'complete') complete = event
  }
  try {
    for (;;) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value || new Uint8Array(), { stream: !done })
      let newline
      while ((newline = buffer.indexOf('\n')) !== -1) {
        consume(buffer.slice(0, newline))
        buffer = buffer.slice(newline + 1)
      }
      if (done) {
        consume(buffer)
        break
      }
    }
  } finally {
    reader.releaseLock()
  }
  if (!complete) throw new Error('The connection ended before completion. Your input is preserved; please retry.')
  return complete
}

export function requestId() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
  )
}
