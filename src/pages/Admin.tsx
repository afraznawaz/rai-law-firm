import { apiUrl } from '../lib/api'
import { useState, useEffect } from 'react'
import supabase from '../lib/supabase'
import Button from '../components/ui/Button'
import { FileText, Inbox, Award, Newspaper, Check, Globe, LogOut, BookOpen, IdCard, Gavel, Loader2, ShieldAlert, LayoutDashboard, HelpCircle, Link2, MessageCircle, MessageSquareQuote, Users, Bot, Menu, X, Library } from 'lucide-react'
import { S } from './admin/styles'
import { checkAdmin } from './admin/api'
import ArticleManager from './admin/ArticleManager'
import CollectionManager from './admin/CollectionManager'
import { BLOG, ARTICLES, CASE_LAWS, LIBRARY, MEMBERSHIPS, CASE_RECORDS, CERTIFICATES, NEWS, FAQS, PORTALS, REVIEWS } from './admin/sections'
import { Dashboard, DirectorySection, ChatbotSection, ReviewSubmissions } from './admin/OpsSections'
import { CommentsSection, MessagesSection, type Message } from './admin/InboxSections'
import AdminLogin from './admin/AdminLogin'
import '../styles/cms.css'

// ─── Sidebar nav items ────────────────────────────────────────────────────────
const NAV = [
  { key: 'dashboard',    icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
  { group: 'Knowledge' },
  { key: 'blog',         icon: <FileText size={18} />,  label: 'Blogs' },
  { key: 'articles',     icon: <BookOpen size={18} />,  label: 'Legal Articles' },
  { key: 'case-law',     icon: <Gavel size={18} />,     label: 'Case Law' },
  { key: 'library',      icon: <Library size={18} />,   label: 'E-Library' },
  { key: 'faq',          icon: <HelpCircle size={18} />, label: 'FAQ' },
  { group: 'Our Work' },
  { key: 'memberships',  icon: <IdCard size={18} />,    label: 'Memberships' },
  { key: 'case-records', icon: <Gavel size={18} />,     label: 'Case Records' },
  { key: 'certs',        icon: <Award size={18} />,     label: 'Certificate Gallery' },
  { key: 'news',         icon: <Newspaper size={18} />, label: 'News & Events' },
  { group: 'Clients' },
  { key: 'messages',     icon: <Inbox size={18} />,     label: 'Messages' },
  { key: 'comments',     icon: <MessageCircle size={18} />, label: 'Comments' },
  { key: 'reviews',      icon: <MessageSquareQuote size={18} />, label: 'Client Reviews' },
  { group: 'Lawyers' },
  { key: 'directory',    icon: <Users size={18} />,     label: 'Lawyer Directory' },
  { group: 'Website' },
  { key: 'portals',      icon: <Link2 size={18} />,     label: 'Legal Portals' },
  { key: 'chatbot',      icon: <Bot size={18} />,       label: 'Chat Assistant' },
] as const

const RECOVERY_KEY = 'ra-password-recovery'

// ─── Set a new password (after opening a reset link) ──────────────────────────
function SetPassword({ email, onDone }: { email: string; onDone: () => void }) {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [err, setErr] = useState(''); const [loading, setLoading] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    if (pw.length < 8) { setErr('Use at least 8 characters.'); return }
    if (pw !== pw2) { setErr('The two passwords do not match.'); return }
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setLoading(false)
    if (error) setErr(error.message); else onDone()
  }
  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'linear-gradient(135deg,#0a2a12,#0d3d1e,#155a2e)', padding:24 }}>
      <div style={{ background:'#fff', borderRadius:16, padding:'44px 38px', width:'100%', maxWidth:400, boxShadow:'0 20px 60px rgba(0,0,0,.3)', textAlign:'center' }}>
        <img src="/uploads/logo-256.webp" alt="RAI" style={{ width:72, height:72, objectFit:'contain', margin:'0 auto 14px', display:'block' }} />
        <h1 style={{ fontFamily:'Georgia,serif', fontSize:'1.5rem', color:'#0d3d1e', marginBottom:4 }}>Set a new password</h1>
        <p style={{ color:'#888', fontSize:'0.83rem', marginBottom:24 }}>{email}</p>
        <form onSubmit={submit} style={{ textAlign:'left' }}>
          <div style={S.grp}><label style={S.lbl}>New password</label><input style={S.inp} type="password" required minLength={8} autoComplete="new-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="At least 8 characters" /></div>
          <div style={S.grp}><label style={S.lbl}>Confirm new password</label><input style={S.inp} type="password" required minLength={8} autoComplete="new-password" value={pw2} onChange={e=>setPw2(e.target.value)} placeholder="Type it again" /></div>
          {err && <div style={{ padding:'9px 12px', background:'#fff0f0', border:'1px solid #fcc', color:'#c00', fontSize:'0.83rem', borderRadius:6, marginBottom:12 }}>{err}</div>}
          <Button type="submit" variant="primary" fullWidth disabled={loading}>{loading ? 'Saving...' : 'Save password'}</Button>
        </form>
      </div>
    </div>
  )
}

// ─── Main Admin ───────────────────────────────────────────────────────────────
type SectionKey = Extract<(typeof NAV)[number], { key: string }>['key']

export default function Admin() {
  const [user, setUser] = useState<any>(null)
  const [token, setToken] = useState('')
  const [ready, setReady] = useState(false)
  const [access, setAccess] = useState<'checking' | 'ok' | 'denied' | 'error'>('checking')
  const [accessErr, setAccessErr] = useState('')
  const [reviewsKey, setReviewsKey] = useState(0) // reloads Client Reviews after a submission is approved
  const [section, setSection] = useState<SectionKey>(() => {
    const h = window.location.hash.slice(1)
    return (NAV.some(n => 'key' in n && n.key === h) ? h : 'dashboard') as SectionKey
  })
  const [unreadCount, setUnreadCount] = useState(0)
  const [messagesKey, setMessagesKey] = useState(0) // counts the unread messages again after one is read or deleted
  const [menuOpen, setMenuOpen] = useState(false)
  // Opened from a password reset link: ask for a new password before anything else.
  const [recovery, setRecovery] = useState(() => { try { return !!sessionStorage.getItem(RECOVERY_KEY) } catch { return false } })
  const [pwSaved, setPwSaved] = useState(false)
  // Keep the admin area out of search results.
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => { m.remove() }
  }, [])
  const go = (key: string) => { setSection(key as SectionKey); setMenuOpen(false); window.scrollTo({ top: 0 }) }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: any) => {
      setUser(session?.user ?? null)
      setToken(session?.access_token ?? '')
      // A reset link that failed or expired leaves no session: forget the reset.
      if (!session) { try { sessionStorage.removeItem(RECOVERY_KEY) } catch { /* ignore */ } setRecovery(false) }
      setReady(true)
    })
    // Also fires after the Google redirect and on every token refresh, so the
    // API always gets a current token.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: string, s: any) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setUser(s?.user ?? null)
      setToken(s?.access_token ?? '')
    })
    return () => subscription.unsubscribe()
  }, [])

  // Only accounts listed in the backend's ADMIN_EMAILS may use the CMS.
  const userId = user?.id
  useEffect(() => {
    if (!token || !userId) return
    checkAdmin(token)
      .then(() => setAccess('ok'))
      .catch((e: any) => { setAccessErr(e.message); setAccess(e.status === 403 || e.status === 401 ? 'denied' : 'error') })
    // re-check only when a different account signs in, not on every token refresh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  useEffect(() => { window.history.replaceState(null, '', `#${section}`) }, [section])

  // A lawyer (not an admin) who just set a new password from a reset link: back to the site's login.
  useEffect(() => {
    if (access === 'denied' && pwSaved) supabase.auth.signOut().finally(() => window.location.replace('/?login=pwsaved'))
  }, [access, pwSaved])

  useEffect(() => {
    if (!token || access !== 'ok') return
    fetch(apiUrl('/api/messages'), { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setUnreadCount(d.filter((m: Message) => !m.read).length) }).catch(() => {})
  }, [token, section, access, messagesKey])

  if (!ready) return <div className="cms-gate"><Loader2 className="rbtn-spin" size={28} /></div>
  // Signed out: the admin sign-in page (opened from the admin icon in the site's navbar).
  if (!user) return <AdminLogin onLogin={(u) => { setAccess('checking'); setUser(u) }} />
  if (recovery) return <SetPassword email={user.email} onDone={() => { try { sessionStorage.removeItem(RECOVERY_KEY) } catch { /* ignore */ } setRecovery(false); setPwSaved(true) }} />
  if (access !== 'ok') return (
    <div className="cms-gate">
      {access === 'checking' ? <Loader2 className="rbtn-spin" size={28} /> : (
        <div className="cms-gate__box">
          <ShieldAlert size={36} color="#dc2626" />
          <h2>{access === 'denied' ? 'No admin access' : 'Could not open the admin panel'}</h2>
          <p>{access === 'denied' ? `${user.email} is signed in but is not an administrator of this website.` : accessErr}</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            {access === 'error' && <Button variant="primary" onClick={() => { setAccess('checking'); checkAdmin(token).then(() => setAccess('ok')).catch((e: any) => { setAccessErr(e.message); setAccess(e.status === 403 ? 'denied' : 'error') }) }}>Try again</Button>}
            <Button variant="outline" icon={<LogOut />} onClick={() => supabase.auth.signOut()}>Sign out</Button>
            <Button variant="outline" href="/">Back to website</Button>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div style={S.root} className="cms-root">
      {/* Mobile top bar */}
      <div className="cms-topbar">
        <button type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        <span>Admin CMS</span>
      </div>
      {menuOpen && <div className="cms-scrim" onClick={() => setMenuOpen(false)} />}

      {/* Sidebar: fixed to the viewport, full height, thin gold edge */}
      <aside style={S.sidebar} className={`cms-sidebar${menuOpen ? ' open' : ''}`}>
        <a href="/" title="Go to the website" style={{ ...S.sLogo, textDecoration:'none' }}>
          <img src="/uploads/logo-256.webp" alt="" style={S.sLogoImg} />
          <span style={S.sLogoTxt}>Admin CMS</span>
        </a>
        <nav style={S.sNav} aria-label="Admin sections">
          {NAV.map(n => 'group' in n ? <div key={n.group} className="cms-nav-group">{n.group}</div> : (
            <button key={n.key} style={{ ...S.sLink, ...(section===n.key ? S.sLinkA : {}) }} className={section === n.key ? 'cms-nav-active' : undefined} aria-current={section === n.key ? 'page' : undefined} onClick={() => go(n.key)}>
              <span>{n.icon}</span>
              <span>{n.label}</span>
              {n.key==='messages' && unreadCount > 0 && <span style={{ marginLeft:'auto', background:'#ef4444', color:'#fff', borderRadius:10, fontSize:'0.7rem', padding:'1px 7px', fontWeight:700 }}>{unreadCount}</span>}
            </button>
          ))}
          <a href="/" style={{ ...S.sLink, textDecoration:'none', marginTop:8 }}><Globe size={18} /> View Website</a>
        </nav>
        <div style={S.sUser}>
          <div style={S.sEmail}>{user.email}</div>
          <Button variant="outline-light" fullWidth icon={<LogOut />} onClick={() => supabase.auth.signOut()}>Sign Out</Button>
        </div>
      </aside>

      {/* Main Content */}
      <main style={S.main} className="cms-main">
        {pwSaved && <div className="cms-note" style={{ marginBottom:16, display:'flex', justifyContent:'space-between', alignItems:'center', gap:12 }}><span><Check size={15} aria-hidden="true" /> Your new password is saved. Use it next time you sign in.</span><button type="button" onClick={() => setPwSaved(false)} style={{ background:'none', border:'none', cursor:'pointer' }} aria-label="Dismiss"><X size={15} /></button></div>}
        {section === 'dashboard'    && <Dashboard token={token} email={user.email} onGo={go} />}
        {section === 'blog'         && <ArticleManager key="blog" token={token} config={BLOG} />}
        {section === 'articles'     && <ArticleManager key="articles" token={token} config={ARTICLES} />}
        {section === 'case-law'     && <CollectionManager key="case-law" token={token} config={CASE_LAWS} />}
        {section === 'library'      && <CollectionManager key="library" token={token} config={LIBRARY} />}
        {section === 'faq'          && <CollectionManager key="faq" token={token} config={FAQS} />}
        {section === 'memberships'  && <CollectionManager key="memberships" token={token} config={MEMBERSHIPS} />}
        {section === 'case-records' && <CollectionManager key="case-records" token={token} config={CASE_RECORDS} />}
        {section === 'certs'        && <CollectionManager key="certs" token={token} config={CERTIFICATES} />}
        {section === 'news'         && <CollectionManager key="news" token={token} config={NEWS} />}
        {section === 'messages'     && <MessagesSection token={token} onRead={() => setMessagesKey(k => k + 1)} />}
        {section === 'comments'     && <CommentsSection token={token} />}
        {section === 'reviews'      && <><ReviewSubmissions token={token} onApproved={() => setReviewsKey(k => k + 1)} /><CollectionManager key={`reviews-${reviewsKey}`} token={token} config={REVIEWS} /></>}
        {section === 'directory'    && <DirectorySection token={token} />}
        {section === 'portals'      && <CollectionManager key="portals" token={token} config={PORTALS} />}
        {section === 'chatbot'      && <ChatbotSection token={token} />}
      </main>
    </div>
  )
}
