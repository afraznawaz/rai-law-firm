// Central backend address for every /api request.
//
// Production (Vercel): set VITE_API_BASE_URL to the Railway backend origin,
// e.g. https://<your-service>.up.railway.app (no trailing slash, no /api).
// Local development: put the local backend origin in .env.local.
// Only public values belong in VITE_ variables: they end up in the browser bundle.

const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''

export const API_BASE_URL = rawBase.trim().replace(/\/+$/, '')

if (!API_BASE_URL && import.meta.env.PROD) {
  console.error('[api] VITE_API_BASE_URL is not set: API requests will go to this site\'s own /api path, which has no backend.')
}

/** Turns "/api/blog?admin=1" into "<VITE_API_BASE_URL>/api/blog?admin=1". */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}
