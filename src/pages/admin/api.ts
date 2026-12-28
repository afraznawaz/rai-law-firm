import { apiUrl } from '../../lib/api'

export class ApiError extends Error {
  status: number
  fields: Record<string, string>
  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message); this.status = status; this.fields = fields || {}
  }
}

async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  let r: Response
  try {
    r = await fetch(apiUrl(path), { ...init, headers: { ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...init.headers } })
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.')
  }
  const data = await r.json().catch(() => null)
  if (!r.ok) {
    const msg = r.status === 401 ? 'Your session has expired. Please sign in again.'
      : r.status === 403 ? 'This account does not have admin access.'
      : data?.error || `Request failed (${r.status})`
    throw new ApiError(r.status, msg, data?.fields)
  }
  return data as T
}

/** Admin calls for one CMS endpoint, e.g. cmsApi(token, '/api/blog-articles'). */
export function cmsApi<T extends { id: number }>(token: string, path: string) {
  return {
    list: () => call<T[]>(token, `${path}?admin=1`).then(d => (Array.isArray(d) ? d : [])),
    create: (body: Partial<T>) => call<T>(token, path, { method: 'POST', body: JSON.stringify(body) }),
    update: (id: number, body: Partial<T>) => call<T>(token, path, { method: 'PUT', body: JSON.stringify({ ...body, id }) }),
    remove: (id: number) => call<{ ok: true }>(token, path, { method: 'DELETE', body: JSON.stringify({ id }) }),
  }
}

export const MAX_UPLOAD_MB = 25
export const MAX_PDF_MB = 50
export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/avif'
export const VIDEO_TYPES = 'video/mp4,video/webm,video/quicktime'
export const PDF_TYPES = 'application/pdf'

export async function uploadMedia(token: string, file: File, folder: string, coverOf?: string): Promise<{ url: string; type: string; name: string; size?: number }> {
  const max = file.type === 'application/pdf' ? MAX_PDF_MB : MAX_UPLOAD_MB
  if (file.size > max * 1024 * 1024) throw new ApiError(413, `File is larger than ${max} MB`)
  const form = new FormData()
  form.append('file', file)
  return call(token, `/api/upload?folder=${encodeURIComponent(folder)}${coverOf ? `&cover_of=${encodeURIComponent(coverOf)}` : ''}`, { method: 'POST', body: form })
}

export function checkAdmin(token: string) {
  return call<{ email: string; admin: true }>(token, '/api/admin-session')
}

/** Any admin API call: adminFetch(token, '/api/bookings', { method: 'PUT', body: {...} }). */
export function adminFetch<T>(token: string, path: string, opts: { method?: string; body?: unknown } = {}) {
  return call<T>(token, path, { method: opts.method || 'GET', ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}) })
}
