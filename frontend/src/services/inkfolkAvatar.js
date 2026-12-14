// Default avatars from Inkfolk (https://ink-folk.vercel.app, MIT), for people without a photo.
// Seeded by the user ID only, so no name or email leaves Plainsight, and renaming keeps the face.
const INKFOLK = 'https://ink-folk.vercel.app/api/v1/folk/svg'

export function inkfolkAvatarUrl(userId, size = 128) {
  if (userId === undefined || userId === null || userId === '') return null
  const params = new URLSearchParams({
    seed: `plainsight-${userId}`,
    size: String(Math.min(2048, Math.max(16, Math.round(size)))),
    shape: 'square',
    motion: 'false',
  })
  return `${INKFOLK}?${params}`
}
