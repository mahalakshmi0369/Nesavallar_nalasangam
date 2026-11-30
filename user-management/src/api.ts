const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export function apiUrl(path: `/api/${string}`): string {
  return `${apiBaseUrl}${path}`
}
