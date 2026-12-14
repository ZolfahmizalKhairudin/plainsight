import { useState } from 'react'
import { assetUrl } from '../services/api'
import { inkfolkAvatarUrl } from '../services/inkfolkAvatar'

// The user's photo if they uploaded one, otherwise their Inkfolk avatar.
// If Inkfolk cannot be reached, their initials show instead.
export default function UserAvatar({ user, size = 128, className, alt = '' }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const src = user?.avatar ? assetUrl(user.avatar) : inkfolkAvatarUrl(user?.id, size)
  if (!src || failedSrc === src) return (user?.name || '?').substring(0, 2).toUpperCase()
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailedSrc(src)} />
}
