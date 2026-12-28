// Whether someone is signed in, for the navbar. Reads what the Supabase client keeps in this
// browser, so ordinary visitors never download the sign-in code.
import { useSyncExternalStore } from 'react'

const CHANGED = 'ra-session'
const LAWYER_KEY = 'ra-lawyer' // set while the signed-in account has a lawyer profile

const hasSession = () => Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k))

type SignIn = 'none' | 'visitor' | 'lawyer'
function current(): SignIn {
  try {
    if (!hasSession()) return 'none'
    return localStorage.getItem(LAWYER_KEY) ? 'lawyer' : 'visitor'
  } catch { return 'none' }
}
function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange) // signed in or out in another tab
  window.addEventListener(CHANGED, onChange)
  return () => { window.removeEventListener('storage', onChange); window.removeEventListener(CHANGED, onChange) }
}
export const useSignIn = () => useSyncExternalStore(subscribe, current)

/** Called by the Supabase client whenever its session changes. */
export function sessionChanged(signedIn: boolean) {
  if (!signedIn) try { localStorage.removeItem(LAWYER_KEY) } catch { /* private mode */ }
  window.dispatchEvent(new Event(CHANGED))
}
export function markLawyer(isLawyer: boolean) {
  try { if (isLawyer) localStorage.setItem(LAWYER_KEY, '1'); else localStorage.removeItem(LAWYER_KEY) } catch { /* private mode */ }
  window.dispatchEvent(new Event(CHANGED))
}

export async function signOut() {
  const { default: supabase } = await import('./supabase')
  // If the server can't be reached, still sign this browser out.
  const { error } = await supabase.auth.signOut()
  if (error) await supabase.auth.signOut({ scope: 'local' })
}
