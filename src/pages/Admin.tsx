import { apiUrl } from '../lib/api'
import { useState, useEffect } from 'react'
import supabase from '../lib/supabase'
import Button from '../components/ui/Button'
import { FileText, Inbox, Scale, Award, Newspaper, ArrowLeft, Trash2, Mail, Check, Pause, Eye, Globe, LogOut, BookOpen, IdCard, Gavel, Loader2, ShieldAlert, LayoutDashboard, HelpCircle, Link2, MessageSquareQuote, Star, Users, Bot, Menu, X } from 'lucide-react'
import { S } from './admin/styles'
import { checkAdmin } from './admin/api'
import ArticleManager from './admin/ArticleManager'
import CollectionManager from './admin/CollectionManager'
import { BLOG, ARTICLES, MEMBERSHIPS, CASE_RECORDS, CERTIFICATES, NEWS, FAQS, PORTALS, REVIEWS } from './admin/sections'
import { Dashboard, GoogleReviewsSection, DirectorySection, ChatbotSection } from './admin/OpsSections'
import '../styles/cms.css'

// ─── Types ───────────────────────────────────────────────────────────────────
interface Message { id: number; name: string; email: string; phone: string; subject: string; message: string; read: boolean; created_at: string }
interface Lawyer { id: number; name: string; email: string; phone: string; bar_number: string; specialization: string; experience: string; bio: string; status: string; created_at: string }

// Show "Sign in with Google" only once the Google provider is enabled in Supabase.
const GOOGLE_SIGNIN = import.meta.env.VITE_GOOGLE_SIGNIN === 'true'

// ─── Sidebar nav items ────────────────────────────────────────────────────────
const NAV = [
  { key: 'dashboard',    icon: <LayoutDashboard size={18} />, label: 'Dashboard' },
  { group: 'Knowledge' },
  { key: 'blog',         icon: <FileText size={18} />,  label: 'Blogs' },
  { key: 'articles',     icon: <BookOpen size={18} />,  label: 'Legal Articles' },
  { key: 'faq',          icon: <HelpCircle size={18} />, label: 'FAQ' },
  { group: 'Our Work' },
  { key: 'memberships',  icon: <IdCard size={18} />,    label: 'Memberships' },
  { key: 'case-records', icon: <Gavel size={18} />,     label: 'Case Records' },
  { key: 'certs',        icon: <Award size={18} />,     label: 'Certificate Gallery' },
  { key: 'news',         icon: <Newspaper size={18} />, label: 'News & Events' },
  { group: 'Clients' },
  { key: 'messages',     icon: <Inbox size={18} />,     label: 'Messages' },
  { key: 'reviews',      icon: <MessageSquareQuote size={18} />, label: 'Client Reviews' },
  { key: 'google-reviews', icon: <Star size={18} />,    label: 'Google Reviews' },
  { group: 'Lawyers' },
  { key: 'directory',    icon: <Users size={18} />,     label: 'Lawyer Directory' },
  { key: 'lawyers',      icon: <Scale size={18} />,     label: 'Lawyer Accounts' },
  { group: 'Website' },
  { key: 'portals',      icon: <Link2 size={18} />,     label: 'Legal Portals' },
  { key: 'chatbot',      icon: <Bot size={18} />,       label: 'Chat Assistant' },
] as const

// ─── Login ────────────────────────────────────────────────────────────────────
// Error from a Supabase email link (e.g. an expired password reset link), read once on load.
const LINK_ERROR = (() => {
  const p = new URLSearchParams(window.location.hash.slice(1))
  if (!p.get('error_code')) return ''
  return p.get('error_code') === 'otp_expired' ? 'That password reset link has expired or was already used. Enter your email and click "Forgot password?" for a new one.' : (p.get('error_description') || '')
})()
const RECOVERY_KEY = 'ra-password-recovery'

function Login({ onLogin }: { onLogin: (u: any) => void }) {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState(LINK_ERROR); const [loading, setLoading] = useState(false)
  const [info, setInfo] = useState('')
  // Sends a reset link that comes back to /admin, where SetPassword takes over.
  const forgot = async () => {
    setErr(''); setInfo('')
    const addr = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { setErr('Enter your email above first, then click "Forgot password?".'); return }
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(addr, { redirectTo: `${window.location.origin}/admin` })
    setLoading(false)
    if (error) setErr(error.message)
    else setInfo(`If ${addr} has an account, a password reset link is on its way. Open it on this device.`)
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setErr('')
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw })
    if (error) {
      // Supabase answers "Invalid login credentials" both for a wrong password and for an
      // email that has no account in this Supabase project's Authentication > Users.
      setErr(error.message === 'Invalid login credentials' ? 'Invalid email or password.' : error.message)
      setLoading(false)
    } else onLogin(data.user)
  }
  // Supabase Google sign-in: goes to Google and comes back to /admin signed in.
  const google = async () => {
    setLoading(true); setErr('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/admin`, queryParams: { prompt: 'select_account' } },
    })
    if (error) { setErr(error.message); setLoading(false) }
  }
  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'linear-gradient(135deg,#0a2a12,#0d3d1e,#155a2e)', padding:24 }}>
      <div style={{ background:'#fff', borderRadius:16, padding:'44px 38px', width:'100%', maxWidth:400, boxShadow:'0 20px 60px rgba(0,0,0,.3)', textAlign:'center' }}>
        <img src="/uploads/upload_1.PNG" alt="RAI" style={{ width:72, height:72, objectFit:'contain', margin:'0 auto 14px', display:'block' }} />
        <h1 style={{ fontFamily:'Georgia,serif', fontSize:'1.5rem', color:'#0d3d1e', marginBottom:4 }}>Admin CMS</h1>
        <p style={{ color:'#888', fontSize:'0.83rem', marginBottom:24 }}>RAI & Associates</p>
        <form onSubmit={submit} style={{ textAlign:'left' }}>
          <div style={S.grp}><label style={S.lbl}>Email</label><input style={S.inp} type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="your@email.com" /></div>
          <div style={S.grp}><label style={S.lbl}>Password</label><input style={S.inp} type="password" required value={pw} onChange={e=>setPw(e.target.value)} placeholder="Password" /></div>
          {err && <div style={{ padding:'9px 12px', background:'#fff0f0', border:'1px solid #fcc', color:'#c00', fontSize:'0.83rem', borderRadius:6, marginBottom:12 }}>{err}</div>}
          {info && <div style={{ padding:'9px 12px', background:'#f0faf4', border:'1px solid #c6e8d0', color:'#0d3d1e', fontSize:'0.83rem', borderRadius:6, marginBottom:12 }}>{info}</div>}
          <Button type="submit" variant="primary" fullWidth disabled={loading}>{loading ? 'Please wait...' : 'Sign In'}</Button>
          <div style={{ textAlign:'right', marginTop:8 }}><button type="button" onClick={forgot} disabled={loading} style={{ background:'none', border:'none', color:'#1a6b3a', fontWeight:700, fontSize:'0.82rem', cursor:'pointer', textDecoration:'underline' }}>Forgot password?</button></div>
        </form>
        {GOOGLE_SIGNIN && <div style={{ marginTop:10 }}><Button variant="outline" fullWidth disabled={loading} onClick={google}>Sign in with Google</Button></div>}
        <div style={{ marginTop:16, display:'flex', justifyContent:'center' }}><Button variant="outline" icon={<ArrowLeft />} href="/">Back to Website</Button></div>
      </div>
    </div>
  )
}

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
        <img src="/uploads/upload_1.PNG" alt="RAI" style={{ width:72, height:72, objectFit:'contain', margin:'0 auto 14px', display:'block' }} />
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

// ─── Messages Section ─────────────────────────────────────────────────────────
function MessagesSection({ token }: { token: string }) {
  const [msgs, setMsgs] = useState<Message[]>([]); const [loading, setLoading] = useState(true); const [open, setOpen] = useState<Message|null>(null)
  const load = async () => { setLoading(true); const r = await fetch(apiUrl('/api/messages'), { headers:{ Authorization:`Bearer ${token}` } }); const d = await r.json(); setMsgs(Array.isArray(d)?d:[]); setLoading(false) }
  useEffect(() => { load() }, [])
  const markRead = async (id: number) => { await fetch(apiUrl('/api/messages'), { method:'PUT', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body:JSON.stringify({ id, read:true }) }); load() }
  const del = async (id: number) => { await fetch(apiUrl('/api/messages'), { method:'DELETE', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body:JSON.stringify({ id }) }); setOpen(null); load() }
  const unread = msgs.filter(m => !m.read).length
  return (
    <div>
      <div style={S.hdr}><div><h1 style={S.hTitle}>Messages</h1><p style={S.hSub}>{msgs.length} total · <span style={{ color:'#ef4444', fontWeight:700 }}>{unread} unread</span></p></div></div>
      {loading ? <p style={{color:'#888'}}>Loading...</p> : msgs.length === 0 ? <div style={{ textAlign:'center', padding:60, color:'#aaa' }}>No messages yet</div> : msgs.map(m => (
        <div key={m.id} style={{ ...S.card, borderLeft: m.read ? '3px solid #e8e8e0' : '3px solid #ef4444', cursor:'pointer' }} onClick={() => { setOpen(m); if(!m.read) markRead(m.id) }}>
          <div style={S.row}>
            <div style={{ flex:1 }}>
              <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:4 }}>
                {!m.read && <span style={S.unread} />}
                <span style={{ fontWeight:700, color:'#0d3d1e' }}>{m.name}</span>
                <span style={S.tag}>{m.subject||'General'}</span>
              </div>
              <div style={{ fontSize:'0.82rem', color:'#666' }}>{m.email} · {m.phone}</div>
              <div style={{ fontSize:'0.83rem', color:'#888', marginTop:4 }}>{m.message?.substring(0,100)}...</div>
            </div>
            <div style={{ fontSize:'0.75rem', color:'#aaa', whiteSpace:'nowrap' as const }}>{new Date(m.created_at).toLocaleDateString('en-PK',{day:'numeric',month:'short',year:'numeric'})}</div>
          </div>
        </div>
      ))}
      {open && (
        <div style={S.modal} onClick={() => setOpen(null)}>
          <div style={{ ...S.modalBox, maxWidth:540 }} onClick={e=>e.stopPropagation()}>
            <h3 style={{ fontFamily:'Georgia,serif', color:'#0d3d1e', marginBottom:4 }}>{open.name}</h3>
            <div style={{ fontSize:'0.8rem', color:'#888', marginBottom:16 }}>{open.email} · {open.phone} · {new Date(open.created_at).toLocaleString('en-PK')}</div>
            <div style={{ marginBottom:8 }}><span style={S.tag}>{open.subject||'General'}</span></div>
            <div style={{ background:'#f8f5ef', borderRadius:8, padding:16, fontSize:'0.92rem', color:'#333', lineHeight:1.7, marginBottom:20 }}>{open.message}</div>
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end' }}>
              <Button variant="danger" icon={<Trash2 />} onClick={() => del(open.id)}>Delete</Button>
              <Button variant="primary" icon={<Mail />} href={`mailto:${open.email}`}>Reply</Button>
              <Button variant="outline" onClick={() => setOpen(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Lawyers Section ──────────────────────────────────────────────────────────
function LawyersSection({ token }: { token: string }) {
  const [lawyers, setLawyers] = useState<Lawyer[]>([]); const [loading, setLoading] = useState(true); const [open, setOpen] = useState<Lawyer|null>(null)
  const load = async () => { setLoading(true); const r = await fetch(apiUrl('/api/lawyers?admin=1'), { headers:{ Authorization:`Bearer ${token}` } }); const d = await r.json(); setLawyers(Array.isArray(d)?d:[]); setLoading(false) }
  useEffect(() => { load() }, [])
  const update = async (id: number, status: string) => { await fetch(apiUrl('/api/lawyers'), { method:'PUT', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body:JSON.stringify({ id, status }) }); load() }
  const del = async (id: number) => { await fetch(apiUrl('/api/lawyers'), { method:'DELETE', headers:{ 'Content-Type':'application/json', Authorization:`Bearer ${token}` }, body:JSON.stringify({ id }) }); setOpen(null); load() }
  const pending = lawyers.filter(l => l.status === 'pending').length
  return (
    <div>
      <div style={S.hdr}><div><h1 style={S.hTitle}>Lawyer Accounts</h1><p style={S.hSub}>Approved accounts can see client leads in the lawyer dashboard · {lawyers.length} registered · <span style={{ color:'#ca8a04', fontWeight:700 }}>{pending} pending approval</span></p></div></div>
      {loading ? <p style={{color:'#888'}}>Loading...</p> : lawyers.length === 0 ? <div style={{ textAlign:'center', padding:60, color:'#aaa' }}>No lawyers registered yet</div> : lawyers.map(l => (
        <div key={l.id} style={{ ...S.card, borderLeft:`3px solid ${l.status==='approved'?'#16a34a':l.status==='pending'?'#ca8a04':'#dc2626'}` }}>
          <div style={S.row}>
            <div style={{ flex:1 }}>
              <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:4 }}>
                <span style={{ fontWeight:700, color:'#0d3d1e', fontSize:'1rem' }}>{l.name}</span>
                <span style={S.badge(l.status)}>{l.status}</span>
              </div>
              <div style={{ fontSize:'0.82rem', color:'#666', marginBottom:3 }}>{l.email} · {l.phone}</div>
              <div style={{ fontSize:'0.82rem', color:'#888' }}>Bar: {l.bar_number} · {l.specialization} · {l.experience}</div>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {l.status === 'pending' && <Button variant="primary" icon={<Check />} onClick={() => update(l.id,'approved')}>Approve</Button>}
              {l.status === 'approved' && <Button variant="outline" icon={<Pause />} onClick={() => update(l.id,'pending')}>Suspend</Button>}
              <Button variant="outline" icon={<Eye />} onClick={() => setOpen(l)}>View</Button>
              <Button variant="danger" icon={<Trash2 />} onClick={() => del(l.id)}>Delete</Button>
            </div>
          </div>
        </div>
      ))}
      {open && (
        <div style={S.modal} onClick={() => setOpen(null)}>
          <div style={{ ...S.modalBox, maxWidth:520 }} onClick={e=>e.stopPropagation()}>
            <h3 style={{ fontFamily:'Georgia,serif', color:'#0d3d1e', marginBottom:4 }}>{open.name}</h3>
            <span style={S.badge(open.status)}>{open.status}</span>
            <div style={{ marginTop:14, display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
              {[['Email',open.email],['Phone',open.phone],['Bar No.',open.bar_number],['Specialization',open.specialization],['Experience',open.experience]].map(([k,v])=>(
                <div key={k}><div style={{ fontSize:'0.72rem', color:'#888', fontWeight:700 }}>{k}</div><div style={{ fontSize:'0.88rem', color:'#333' }}>{v||'—'}</div></div>
              ))}
            </div>
            {open.bio && <div style={{ marginTop:12, background:'#f8f5ef', borderRadius:8, padding:12, fontSize:'0.88rem', color:'#555', lineHeight:1.6 }}>{open.bio}</div>}
            <div style={{ display:'flex', gap:10, justifyContent:'flex-end', marginTop:20 }}>
              {open.status==='pending' && <Button variant="primary" icon={<Check />} onClick={() => { update(open.id,'approved'); setOpen(null) }}>Approve</Button>}
              <Button variant="danger" icon={<Trash2 />} onClick={() => del(open.id)}>Delete</Button>
              <Button variant="outline" onClick={() => setOpen(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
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
  const [section, setSection] = useState<SectionKey>(() => {
    const h = window.location.hash.slice(1)
    return (NAV.some(n => 'key' in n && n.key === h) ? h : 'dashboard') as SectionKey
  })
  const [unreadCount, setUnreadCount] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  // Opened from a password reset link: ask for a new password before anything else.
  const [recovery, setRecovery] = useState(() => { try { return !!sessionStorage.getItem(RECOVERY_KEY) } catch { return false } })
  const [pwSaved, setPwSaved] = useState(false)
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

  useEffect(() => {
    if (!token || access !== 'ok') return
    fetch(apiUrl('/api/messages'), { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then(d => { if (Array.isArray(d)) setUnreadCount(d.filter((m: Message) => !m.read).length) }).catch(() => {})
  }, [token, section, access])

  if (!ready) return <div className="cms-gate"><Loader2 className="rbtn-spin" size={28} /></div>
  if (!user) return <Login onLogin={(u) => { setAccess('checking'); setUser(u) }} />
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
        <div style={S.sLogo}>
          <img src="/uploads/upload_1.PNG" alt="RAI" style={S.sLogoImg} />
          <span style={S.sLogoTxt}>Admin CMS</span>
        </div>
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
        {section === 'faq'          && <CollectionManager key="faq" token={token} config={FAQS} />}
        {section === 'memberships'  && <CollectionManager key="memberships" token={token} config={MEMBERSHIPS} />}
        {section === 'case-records' && <CollectionManager key="case-records" token={token} config={CASE_RECORDS} />}
        {section === 'certs'        && <CollectionManager key="certs" token={token} config={CERTIFICATES} />}
        {section === 'news'         && <CollectionManager key="news" token={token} config={NEWS} />}
        {section === 'messages'     && <MessagesSection token={token} />}
        {section === 'reviews'      && <CollectionManager key="reviews" token={token} config={REVIEWS} />}
        {section === 'google-reviews' && <GoogleReviewsSection token={token} />}
        {section === 'directory'    && <DirectorySection token={token} />}
        {section === 'lawyers'      && <LawyersSection  token={token} />}
        {section === 'portals'      && <CollectionManager key="portals" token={token} config={PORTALS} />}
        {section === 'chatbot'      && <ChatbotSection token={token} />}
      </main>
    </div>
  )
}
