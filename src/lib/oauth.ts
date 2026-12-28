// Set just before the lawyer Google sign-in redirect; read when the browser comes
// back to the site so the lawyer login/register page reopens and finishes.
export const LAWYER_OAUTH_KEY = 'ra-lawyer-oauth'

// Set just before a Google sign-in started from an article's comment box: the article
// to come back to. Google always returns to the homepage address, which is the one
// Supabase allows, so the article is reopened from here.
export const COMMENT_OAUTH_KEY = 'ra-comment-oauth'

/** True on the visit where the reader has just come back from Google to comment. */
export let commentLoginResumed = false
/** Why Google sign-in failed, if it did. */
export let commentLoginError = ''

const ARTICLE_PATH = /^\/(blog|articles)\/[a-z0-9-]+\/?$/

// The confirmation email for a new commenter's account opens in a new tab, so the article is
// kept for all tabs of this browser.
const COMMENT_SIGNUP_KEY = 'ra-comment-signup'
export function rememberCommentSignup() {
  try { localStorage.setItem(COMMENT_SIGNUP_KEY, window.location.pathname) } catch { /* private mode */ }
}

/** Runs once, before the first page is shown: sign-ins always return to "/", so go on to the page they started from. */
export function resumeSignIn() {
  const { pathname, search, hash } = window.location
  if (pathname !== '/') return
  const params = new URLSearchParams(hash.slice(1) || search)
  const failed = params.has('error') || params.has('error_description')
  const signedIn = params.has('access_token') || params.has('code')

  // /?login=… (password saved, email confirmed, expired link) and lawyers back from Google.
  let lawyer = new URLSearchParams(search).has('login')
  try { lawyer ||= !!sessionStorage.getItem(LAWYER_OAUTH_KEY) } catch { /* private mode */ }
  if (lawyer) { window.history.replaceState({}, '', `/login${search}${hash}`); return }

  let path: string | null = null
  let fromEmail = false
  try {
    path = sessionStorage.getItem(COMMENT_OAUTH_KEY)
    sessionStorage.removeItem(COMMENT_OAUTH_KEY)
    if (!path && (failed || signedIn)) {
      path = localStorage.getItem(COMMENT_SIGNUP_KEY)
      localStorage.removeItem(COMMENT_SIGNUP_KEY)
      fromEmail = true
    }
  } catch { /* private mode */ }
  if (!failed && !signedIn) return // an ordinary visit, or came back without finishing
  if (!path || !ARTICLE_PATH.test(path)) {
    // An email confirmed in another browser: still finish the sign-in.
    if (signedIn) void import('./supabase').then(({ default: s }) => s.auth.getSession()).catch(() => {})
    return
  }
  commentLoginResumed = true
  if (failed) commentLoginError = fromEmail
    ? 'That confirmation link has expired or was already used. Try logging in, or create the account again.'
    : 'Google sign-in did not finish. Please try again.'
  // The Supabase client reads the sign-in details from the address, then clears them.
  window.history.replaceState({}, '', failed ? path : path + search + hash)
}
