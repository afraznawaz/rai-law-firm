// A message shown once on the homepage, such as after signing in or registering.
import { useSyncExternalStore } from 'react'
import { navigate } from './router'

export type Notice = { text: string; action?: { label: string; href: string } }

let notice: Notice | null = null
const listeners = new Set<() => void>()
const set = (n: Notice | null) => { notice = n; listeners.forEach(l => l()) }

export const useNotice = () => useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => notice)
export const clearNotice = () => set(null)

/** Opens the homepage with a message at the top. */
export function goHome(n: Notice) {
  set(n)
  navigate('/', { replace: true })
}
