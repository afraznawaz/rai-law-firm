// Comments under a blog post or legal article. Anyone can read them; only a
// signed-in visitor can write one. The database enforces this too (row level
// security on article_comments), so it can't be bypassed from the browser.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import supabase from '../lib/supabase'
import { COMMENT_OAUTH_KEY, commentLoginError, commentLoginResumed, rememberCommentSignup } from '../lib/oauth'
import Button from './ui/Button'
import GoogleIcon from './GoogleIcon'

interface Comment { id: number; user_name: string | null; comment: string; created_at: string }

const displayName = (u: User) => u.user_metadata?.full_name || u.email?.split('@')[0] || 'User'

export default function ArticleComments({ articleId, articleType, onCount }: { articleId: number; articleType: 'blog_post' | 'blog_article'; onCount?: (n: number) => void }) {
  const [user, setUser] = useState<User | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [text, setText] = useState('')
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const box = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('article_comments').select('id,user_name,comment,created_at')
      .eq('article_id', articleId).eq('article_type', articleType).order('created_at', { ascending: false })
    setLoadFailed(!!error)
    if (!error) { setComments(data || []); onCount?.(data?.length || 0) }
    setLoading(false)
  }, [articleId, articleType, onCount])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => subscription.unsubscribe()
  }, [])

  // Back from Google: continue at the comment box instead of the top of the article.
  useEffect(() => {
    if (commentLoginResumed && !loading) box.current?.scrollIntoView({ block: 'center' })
  }, [loading])

  const post = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !text.trim()) return
    setPosting(true); setError('')
    const { error } = await supabase.from('article_comments')
      .insert({ article_id: articleId, article_type: articleType, user_id: user.id, user_name: displayName(user), comment: text.trim() })
    if (error) setError('Your comment could not be posted. Please sign in again and retry.')
    else { setText(''); await load() }
    setPosting(false)
  }

  return (
    <div className="ba-comments">
      <h3 className="ba-comments__title">Comments ({comments.length})</h3>
      {loading ? <p className="ba-comments__loading">Loading comments...</p>
        : loadFailed ? <p className="ba-comments__empty">Comments could not be loaded. Please refresh the page.</p>
        : comments.length === 0 && <p className="ba-comments__empty">No comments yet. Be the first to comment!</p>}
      {comments.map(c => (
        <div key={c.id} className="ba-comment">
          <div className="ba-comment__avatar" aria-hidden="true">{(c.user_name || 'U').charAt(0).toUpperCase()}</div>
          <div>
            <div className="ba-comment__name">{c.user_name || 'User'}</div>
            <div className="ba-comment__date">{new Date(c.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
            <div className="ba-comment__text">{c.comment}</div>
          </div>
        </div>
      ))}
      <div className="ba-comment-form" ref={box}>
        <h4>Leave a Comment</h4>
        {user ? (
          <form onSubmit={post}>
            <p className="ba-comment-as">Commenting as <strong>{displayName(user)}</strong>. <button type="button" onClick={() => void supabase.auth.signOut()}>Sign out</button></p>
            <textarea required rows={4} maxLength={5000} aria-label="Your comment" placeholder="Write your comment..." value={text} onChange={e => setText(e.target.value)} className="ba-comment-input" />
            {error && <p className="ba-comment-error" role="alert">{error}</p>}
            <Button type="submit" variant="primary" disabled={posting}>{posting ? 'Posting...' : 'Post Comment'}</Button>
          </form>
        ) : <CommentLogin />}
      </div>
    </div>
  )
}

type EmailMode = 'login' | 'signup' | null

function CommentLogin() {
  const [mode, setMode] = useState<EmailMode>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(commentLoginError)
  const [info, setInfo] = useState('')

  const choose = (m: EmailMode) => { setMode(m); setError(''); setInfo('') }

  const google = async () => {
    setBusy(true); setError(''); setInfo('')
    try { sessionStorage.setItem(COMMENT_OAUTH_KEY, window.location.pathname) } catch { /* private mode */ }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } },
    })
    if (error) {
      try { sessionStorage.removeItem(COMMENT_OAUTH_KEY) } catch { /* ignore */ }
      setError(error.message); setBusy(false)
    }
  }

  const logIn = async () => {
    // On success the auth listener above swaps this box for the comment form.
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (!error) return
    setError(error.code === 'invalid_credentials' ? 'That email and password do not match an account. New here? Create an account below.'
      : error.code === 'email_not_confirmed' ? 'Please confirm your email first, using the link we sent you.'
      : error.message)
  }

  const signUp = async () => {
    if (!name.trim()) { setError('Please enter your name.'); return }
    if (!/[a-z]/i.test(password) || !/\d/.test(password)) { setError('Use both letters and numbers in the password.'); return }
    rememberCommentSignup()
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: `${window.location.origin}/` },
    })
    if (error) { setError(error.message); return }
    if (data.session) return // no confirmation needed: signed in already
    setMode('login'); setPassword('')
    setInfo(`We've sent a confirmation link to ${email.trim()}. Open it to come back to this article and comment. If you already have an account with this email, log in below.`)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true); setError(''); setInfo('')
    try { await (mode === 'signup' ? signUp() : logIn()) }
    catch { setError('Could not connect. Please try again.') }
    finally { setBusy(false) }
  }

  const forgot = async () => {
    setError(''); setInfo('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Enter your email above first, then click "Forgot password?".'); return }
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/admin` })
    setBusy(false)
    if (error) setError(error.message)
    else setInfo(`If ${email.trim()} has an account, a password reset link is on its way.`)
  }

  return (
    <div className="ba-comment-login">
      <p>You must be logged in to post a comment. Your name will be shown with it.</p>
      {error && <p className="ba-comment-error" role="alert">{error}</p>}
      {info && <p className="ba-comment-info" role="status">{info}</p>}
      <button type="button" className="la-google__btn" onClick={google} disabled={busy}><GoogleIcon /> Continue with Google</button>
      {mode === null ? <button type="button" className="ba-comment-login__toggle" onClick={() => choose('login')}>Use email instead</button> : (
        <form className="ba-comment-login__form" onSubmit={submit}>
          {mode === 'signup' && <label>Your name<input required autoComplete="name" maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>}
          <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label>Password<input type="password" required minLength={mode === 'signup' ? 8 : undefined} maxLength={72} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? 'Min 8, letters + numbers' : undefined} value={password} onChange={e => setPassword(e.target.value)} /></label>
          <Button type="submit" variant="primary" fullWidth disabled={busy}>{busy ? 'Please wait...' : mode === 'signup' ? 'Create account' : 'Log in'}</Button>
          {mode === 'login'
            ? <p className="ba-comment-login__switch">New here? <button type="button" onClick={() => choose('signup')}>Create an account</button> · <button type="button" onClick={forgot} disabled={busy}>Forgot password?</button></p>
            : <p className="ba-comment-login__switch">Already have an account? <button type="button" onClick={() => choose('login')}>Log in</button></p>}
        </form>
      )}
    </div>
  )
}
