// Small helpers shared by the admin screens that are not simple content lists.
/* eslint-disable react-refresh/only-export-components */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { S } from './styles'
import { adminFetch } from './api'

// Load something once (and again on reload()), with loading and error states.
export function useAdminData<T>(token: string, path: string, initial: T) {
  const [data, setData] = useState<T>(initial)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [nonce, setNonce] = useState(0)
  useEffect(() => {
    let alive = true
    adminFetch<T>(token, path)
      .then(d => { if (alive) { setData(d); setError('') } })
      .catch((e: Error) => { if (alive) setError(e.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [token, path, nonce])
  const reload = useCallback(() => setNonce(n => n + 1), [])
  const retry = useCallback(() => { setLoading(true); setNonce(n => n + 1) }, [])
  return { data, loading, error, reload, retry }
}

export function Header({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return <div style={S.hdr} className="cms-hdr"><div><h1 style={S.hTitle}>{title}</h1>{sub && <p style={S.hSub}>{sub}</p>}</div>{children}</div>
}

export const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
