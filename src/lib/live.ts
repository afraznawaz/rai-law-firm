// Live updates from the admin CMS. One shared connection to /api/live per tab;
// when an admin saves, publishes, hides or deletes something, components that
// show that content re-read it straight away, without a page refresh.
import { useEffect, useState } from 'react'
import { apiUrl } from './api'
import { reloadIfOutdated } from './version'

type Listener = (resource: string) => void
const listeners = new Set<Listener>()
let source: EventSource | null = null
let connectedBefore = false

function emit(resource: string) {
  reloadIfOutdated()
  listeners.forEach(l => l(resource))
}

function connect() {
  if (source || typeof window === 'undefined' || typeof EventSource === 'undefined') return
  source = new EventSource(apiUrl('/api/live'))
  source.addEventListener('change', e => {
    try { emit(JSON.parse((e as MessageEvent).data).resource) } catch { /* ignore malformed */ }
  })
  // After a dropped connection comes back, re-read everything in case a change was missed.
  source.onopen = () => { if (connectedBefore) emit('*'); connectedBefore = true }
  // Phones and laptops pause background tabs; catch up when the page is shown again.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') emit('*') })
}

/**
 * A number that goes up whenever one of these API resources changes
 * (names as in /api/<name>, e.g. 'blog', 'faqs'). Put it in an effect's
 * dependencies to re-fetch that content.
 */
export function useLiveVersion(...resources: string[]): number {
  const [version, setVersion] = useState(0)
  const key = resources.join(',')
  useEffect(() => {
    connect()
    const names = key.split(',')
    const l: Listener = r => { if (r === '*' || names.includes(r)) setVersion(v => v + 1) }
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [key])
  return version
}
