import api from './api'

export const directDocumentUploads = import.meta.env.VITE_DIRECT_DOCUMENT_UPLOAD === 'true'

export function uploadDocumentToStorage(file, signal) {
  return uploadToTemporaryStorage(file, { signal })
}

export async function uploadToTemporaryStorage(file, { filename = file.name, purpose = 'document', signal } = {}) {
  const { data } = await api.post('/temporary-uploads', { filename, size: file.size, purpose }, { signal })
  const body = new FormData()
  body.append('cacheControl', '0')
  body.append('', file, filename)
  const result = await fetch(data.url, { method: 'PUT', body, signal, credentials: 'omit' })
  if (!result.ok) throw new Error('The private upload did not complete. Please try again.')
  return data.ticket
}
