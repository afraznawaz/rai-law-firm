// Firebase Authentication, used only for the admin "Sign in with Google" button.
//
// All values are public web-app settings (Firebase console > Project settings >
// Your apps > Web app). They are safe in the browser bundle; access is enforced
// by the backend, which verifies the token and checks ADMIN_EMAILS.
// When VITE_FIREBASE_API_KEY is empty the button is hidden and nothing loads.
import type { Auth, User } from 'firebase/auth'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
}

export const firebaseEnabled = !!(config.apiKey && config.authDomain && config.projectId)

let authPromise: Promise<Auth> | null = null

// The SDK is loaded on demand so the public pages don't download it.
function getFirebaseAuth(): Promise<Auth> {
  if (!authPromise) {
    authPromise = (async () => {
      const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([import('firebase/app'), import('firebase/auth')])
      const app = getApps()[0] || initializeApp(config)
      return getAuth(app)
    })()
  }
  return authPromise
}

export async function signInWithGoogle(): Promise<User> {
  const auth = await getFirebaseAuth()
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth')
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  const cred = await signInWithPopup(auth, provider)
  return cred.user
}

/** Calls back with the signed-in Google user and a fresh ID token (refreshed hourly), or nulls. */
export function onFirebaseToken(cb: (user: User | null, token: string) => void): () => void {
  if (!firebaseEnabled) return () => {}
  let unsub: (() => void) | null = null
  let cancelled = false
  getFirebaseAuth().then(async (auth) => {
    const { onIdTokenChanged } = await import('firebase/auth')
    if (cancelled) return
    unsub = onIdTokenChanged(auth, async (u) => cb(u, u ? await u.getIdToken() : ''))
  }).catch((e) => console.error('[firebase]', e))
  return () => { cancelled = true; unsub?.() }
}

export async function firebaseSignOut(): Promise<void> {
  if (!firebaseEnabled) return
  const auth = await getFirebaseAuth()
  await auth.signOut()
}
