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

export function resumeCommentLogin() {
  let path: string | null = null
  try { path = sessionStorage.getItem(COMMENT_OAUTH_KEY); sessionStorage.removeItem(COMMENT_OAUTH_KEY) } catch { return }
  const { pathname, search, hash } = window.location
  if (!path || pathname !== '/' || !/^\/(blog|articles)\/[a-z0-9-]+\/?$/.test(path)) return
  const params = new URLSearchParams(hash.slice(1) || search)
  const failed = params.has('error') || params.has('error_description')
  if (!failed && !params.has('access_token') && !params.has('code')) return // came back without finishing
  commentLoginResumed = true
  if (failed) commentLoginError = 'Google sign-in did not finish. Please try again.'
  // The Supabase client reads the sign-in details from the address, then clears them.
  window.history.replaceState({}, '', failed ? path : path + search + hash)
}
