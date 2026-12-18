/**
 * Resolve an image URL: handles external URLs (https://) and local server-served
 * upload paths (/uploads/...) across development, LAN testing, and production.
 */
export function resolveImageUrl(pathOrUrl) {
  if (!pathOrUrl) return ''
  if (/^https?:\/\//i.test(pathOrUrl) || pathOrUrl.startsWith('data:')) {
    return pathOrUrl
  }
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`

  if (import.meta.env.DEV) {
    const envUrl = import.meta.env.VITE_API_URL
    if (
      typeof window !== 'undefined' &&
      window.location.hostname &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      if (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1')) {
        return `${window.location.protocol}//${window.location.hostname}:5001${cleanPath}`
      }
      return `${envUrl.replace(/\/$/, '')}${cleanPath}`
    }
    return `${(envUrl || 'http://localhost:5001').replace(/\/$/, '')}${cleanPath}`
  }

  // Production: use VITE_API_URL if configured, otherwise relative path
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
  return base ? `${base}${cleanPath}` : cleanPath
}
