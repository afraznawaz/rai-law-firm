// Admin screens that are not simple content lists: Dashboard, Google reviews, Lawyer Directory approvals and Chatbot settings.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Plus, Trash2, Loader2, RefreshCw, Check, X, Eye, Save, Star } from 'lucide-react'
import Button from '../../components/ui/Button'
import { S } from './styles'
import { adminFetch } from './api'
import { Notice, Field, ConfirmDelete, LoadingList, LoadError, type Flash } from './ui'

// Load something once (and again on reload()), with loading and error states.
function useAdminData<T>(token: string, path: string, initial: T) {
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

function Header({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return <div style={S.hdr} className="cms-hdr"><div><h1 style={S.hTitle}>{title}</h1>{sub && <p style={S.hSub}>{sub}</p>}</div>{children}</div>
}

const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })

// ─── Dashboard ────────────────────────────────────────────────────────────────
type Stat = { total: number | null; published?: number | null; unread?: number | null; pending?: number | null }
const TILES: { key: string; section: string; label: string; extra?: [keyof Stat, string] }[] = [
  { key: 'blog', section: 'blog', label: 'Blog posts', extra: ['published', 'published'] },
  { key: 'articles', section: 'articles', label: 'Legal articles', extra: ['published', 'published'] },
  { key: 'caseLaws', section: 'case-law', label: 'Case law', extra: ['published', 'published'] },
  { key: 'messages', section: 'messages', label: 'Messages', extra: ['unread', 'unread'] },
  { key: 'lawyerProfiles', section: 'directory', label: 'Lawyer Directory', extra: ['pending', 'awaiting approval'] },
  { key: 'reviews', section: 'reviews', label: 'Client reviews', extra: ['published', 'shown'] },
  { key: 'googleReviews', section: 'google-reviews', label: 'Google reviews' },
  { key: 'memberships', section: 'memberships', label: 'Memberships', extra: ['published', 'shown'] },
  { key: 'caseRecords', section: 'case-records', label: 'Case records', extra: ['published', 'shown'] },
  { key: 'certificates', section: 'certs', label: 'Certificates', extra: ['published', 'shown'] },
  { key: 'news', section: 'news', label: 'News & events', extra: ['published', 'shown'] },
  { key: 'faqs', section: 'faq', label: 'FAQ answers', extra: ['published', 'shown'] },
  { key: 'portals', section: 'portals', label: 'Legal portals', extra: ['published', 'shown'] },
]

export function Dashboard({ token, email, onGo }: { token: string; email: string; onGo: (section: string) => void }) {
  const { data, loading, error, retry } = useAdminData<Record<string, Stat>>(token, '/api/admin-stats', {})
  return (
    <div>
      <Header title="Dashboard" sub={`Signed in as ${email}`} />
      {loading ? <LoadingList /> : error ? <LoadError text={error} onRetry={retry} /> : (
        <div className="cms-stats">
          {TILES.map(t => {
            const s = data[t.key]
            const n = s?.total
            const x = t.extra && s ? s[t.extra[0]] : null
            const alert = t.extra && ['unread', 'pending'].includes(t.extra[0]) && !!x
            return (
              <button key={t.key} type="button" className={`cms-stat${alert ? ' cms-stat--alert' : ''}`} onClick={() => onGo(t.section)}>
                <span className="cms-stat__num">{n ?? '—'}</span>
                <span className="cms-stat__label">{t.label}</span>
                {t.extra && x != null && <span className="cms-stat__extra">{x} {t.extra[1]}</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─── Google reviews ───────────────────────────────────────────────────────────
interface LastSync { at: string; ok: boolean; added?: number; updated?: number; returned?: number; rating?: number | null; total?: number | null; error?: string }
interface GReview { id: number; author_name: string; rating: number; text: string; relative_time: string; google_review_id: string; created_at: string }

export function GoogleReviewsSection({ token }: { token: string }) {
  const { data, loading, error, reload, retry } = useAdminData<{ reviews: GReview[]; has_api_key: boolean; place_id: string | null; last_sync?: LastSync | null }>(token, '/api/google-reviews', { reviews: [], has_api_key: false, place_id: null })
  const [flash, setFlash] = useState<Flash>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [form, setForm] = useState<{ author_name: string; rating: string; text: string; relative_time: string } | null>(null)
  const [del, setDel] = useState<GReview | null>(null)

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key); setFlash(null)
    try { setFlash({ kind: 'ok', text: await fn() }); reload() } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusy(null)
  }
  const sync = () => run('sync', async () => {
    const r = await adminFetch<{ new_inserted: number; updated?: number; total_from_google: number }>(token, '/api/google-reviews', { method: 'POST', body: { action: 'sync' } })
    return `Synced with Google: ${r.new_inserted} new, ${r.updated || 0} updated, of ${r.total_from_google} that Google returned.`
  })
  const add = () => form && run('add', async () => {
    await adminFetch(token, '/api/google-reviews', { method: 'POST', body: { action: 'manual_add', ...form, rating: Number(form.rating) } })
    setForm(null); return 'Review added. It now shows on the website.'
  })
  const remove = () => del && run('del', async () => {
    await adminFetch(token, '/api/google-reviews', { method: 'DELETE', body: { id: del.id } }); setDel(null); return 'Review removed from the website.'
  })

  return (
    <div>
      <Header title="Google Reviews" sub="Reviews from your Google Business Profile, shown on the website. With sync on, new reviews are picked up automatically every 6 hours.">
        <div style={{ display: 'flex', gap: 8 }}>
          {data.has_api_key && <Button variant="outline" icon={busy === 'sync' ? <Loader2 className="rbtn-spin" /> : <RefreshCw />} disabled={!!busy} onClick={sync}>Sync from Google</Button>}
          <Button variant="primary" icon={<Plus />} onClick={() => setForm({ author_name: '', rating: '5', text: '', relative_time: '' })}>Add review</Button>
        </div>
      </Header>
      <Notice flash={flash} onClose={() => setFlash(null)} />
      {!loading && !error && !data.has_api_key && <div className="cms-note">Automatic sync is off: the server needs a Google Places API key and your Place ID (GOOGLE_PLACES_API_KEY and GOOGLE_PLACE_ID on Railway). Until then you can add reviews by hand.</div>}
      {!loading && !error && data.has_api_key && data.last_sync && (
        <div className="cms-note">{data.last_sync.ok
          ? `Last synced ${new Date(data.last_sync.at).toLocaleString()}: ${data.last_sync.added} new, ${data.last_sync.updated} updated.${data.last_sync.rating ? ` Google rating ${data.last_sync.rating} from ${data.last_sync.total} reviews.` : ''} Google shares at most 5 reviews at a time, so older ones are kept from earlier syncs.`
          : `Last sync failed ${new Date(data.last_sync.at).toLocaleString()}: ${data.last_sync.error}`}</div>
      )}
      {form && (
        <form style={{ ...S.panel, marginBottom: 14 }} onSubmit={e => { e.preventDefault(); add() }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px 180px', gap: 12 }} className="cms-form-grid">
            <Field label="Reviewer name" required><input style={S.inp} required maxLength={120} value={form.author_name} onChange={e => setForm({ ...form, author_name: e.target.value })} /></Field>
            <Field label="Rating" required><select style={S.inp} value={form.rating} onChange={e => setForm({ ...form, rating: e.target.value })}>{['5', '4', '3', '2', '1'].map(v => <option key={v} value={v}>{'★'.repeat(Number(v))}</option>)}</select></Field>
            <Field label="When" hint="e.g. 2 weeks ago"><input style={S.inp} maxLength={60} value={form.relative_time} onChange={e => setForm({ ...form, relative_time: e.target.value })} /></Field>
          </div>
          <Field label="Review text" required><textarea style={{ ...S.inp, resize: 'vertical' }} rows={4} required maxLength={3000} value={form.text} onChange={e => setForm({ ...form, text: e.target.value })} /></Field>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
            <Button type="submit" variant="primary" icon={busy === 'add' ? <Loader2 className="rbtn-spin" /> : <Save />} disabled={busy === 'add' || !form.author_name.trim() || !form.text.trim()}>Save review</Button>
          </div>
        </form>
      )}
      {loading ? <LoadingList /> : error ? <LoadError text={error} onRetry={retry} /> : data.reviews.length === 0 ? (
        <div className="cms-empty"><p>No Google reviews yet.</p></div>
      ) : data.reviews.map(r => (
        <div key={r.id} style={S.card} className="cms-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontWeight: 700, color: '#0d3d1e' }}>{r.author_name}</span>
              <span style={{ color: '#c9a84c', display: 'inline-flex' }}>{Array.from({ length: r.rating || 0 }, (_, i) => <Star key={i} size={13} fill="currentColor" />)}</span>
              <span style={S.tag}>{r.google_review_id.startsWith('manual_') ? 'Added by hand' : 'From Google'}</span>
              <span style={{ fontSize: '0.75rem', color: '#aaa' }}>{r.relative_time}</span>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#555' }}>{r.text}</div>
          </div>
          <div className="cms-row__actions"><Button variant="danger" icon={<Trash2 />} onClick={() => setDel(r)}>Delete</Button></div>
        </div>
      ))}
      {del && <ConfirmDelete name={`review by ${del.author_name}`} busy={busy === 'del'} onCancel={() => setDel(null)} onConfirm={remove} />}
    </div>
  )
}

// ─── Lawyer Directory (public "Find a Lawyer" list) ───────────────────────────
interface Profile {
  id: number; full_name: string | null; father_name?: string | null; cnic?: string | null; dob?: string | null; gender?: string | null
  phone: string | null; whatsapp?: string | null; email: string | null; city: string | null; address?: string | null
  bar_council: string | null; bar_number: string | null; enrollment_date?: string | null; experience_years: number | null
  current_firm?: string | null; designation?: string | null; specialization: string | null; court_levels?: string | null; languages?: string | null
  law_degree?: string | null; university?: string | null; graduation_year?: number | null; additional_qualifications?: string | null
  bio: string | null; profile_photo_url: string | null; linkedin?: string | null; website?: string | null; fee_range?: string | null
  available_for_consultation?: boolean | null; status: string; approved: boolean; created_at: string; email_confirmed?: boolean | null
}
type Row = [string, ReactNode]
const link = (href: string | null | undefined, label?: string) => href ? <a href={/^https?:\/\//i.test(href) ? href : `https://${href}`} target="_blank" rel="noopener noreferrer">{label || href}</a> : null
// Every field of a registration, grouped the way the registration form asks for them.
function profileGroups(p: Profile): { title: string; rows: Row[] }[] {
  const digits = (v?: string | null) => (v || '').replace(/[^\d]/g, '')
  return [
    { title: 'Personal', rows: [['Full name', p.full_name], ["Father's name", p.father_name], ['CNIC', p.cnic], ['Date of birth', p.dob], ['Gender', p.gender]] },
    { title: 'Contact', rows: [
      ['Email', p.email ? <a href={`mailto:${p.email}`}>{p.email}</a> : null],
      ...(p.email_confirmed == null ? [] : [['Email confirmed', p.email_confirmed ? 'Yes' : 'Not yet'] as Row]),
      ['Phone', p.phone ? <a href={`tel:${p.phone}`}>{p.phone}</a> : null],
      ['WhatsApp', p.whatsapp ? <a href={`https://wa.me/${digits(p.whatsapp).replace(/^0/, '92')}`} target="_blank" rel="noopener noreferrer">{p.whatsapp}</a> : null],
      ['City', p.city], ['Address', p.address]] },
    { title: 'Bar and practice', rows: [['Bar council', p.bar_council], ['Bar / licence number', p.bar_number], ['Enrolment date', p.enrollment_date],
      ['Experience', p.experience_years ? `${p.experience_years} years` : null], ['Current firm', p.current_firm], ['Designation', p.designation],
      ['Practice areas', p.specialization], ['Courts', p.court_levels], ['Languages', p.languages], ['Fee range', p.fee_range],
      ['Takes consultations', p.available_for_consultation == null ? null : p.available_for_consultation ? 'Yes' : 'No']] },
    { title: 'Education', rows: [['Law degree', p.law_degree], ['University', p.university], ['Graduation year', p.graduation_year ? String(p.graduation_year) : null], ['Other qualifications', p.additional_qualifications]] },
    { title: 'Online', rows: [['LinkedIn', link(p.linkedin)], ['Website', link(p.website)]] },
    { title: 'Record', rows: [['Status', p.status], ['Registered', new Date(p.created_at).toLocaleString()]] },
  ]
}
const PROFILE_FILTERS = ['pending', 'unconfirmed', 'approved', 'rejected', 'suspended', 'all'] as const
const FILTER_LABEL: Record<string, string> = { unconfirmed: 'Awaiting email' }
// A registration waits for the lawyer to confirm their email before it needs review.
const inFilter = (p: Profile, f: string) => f === 'all' ? true
  : f === 'pending' ? p.status === 'pending' && p.email_confirmed !== false
  : f === 'unconfirmed' ? p.status === 'pending' && p.email_confirmed === false
  : p.status === f

export function DirectorySection({ token }: { token: string }) {
  const { data, loading, error, reload, retry } = useAdminData<Profile[]>(token, '/api/lawyer-auth?action=list', [])
  const [filter, setFilter] = useState<(typeof PROFILE_FILTERS)[number]>('pending')
  const [flash, setFlash] = useState<Flash>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [open, setOpen] = useState<Profile | null>(null)

  const setStatus = async (p: Profile, status: string) => {
    setBusy(p.id); setFlash(null)
    try {
      await adminFetch(token, '/api/lawyer-auth', { method: 'PUT', body: { id: p.id, status } })
      setFlash({ kind: 'ok', text: status === 'approved' ? `${p.full_name} is now listed in the Lawyer Directory.` : `${p.full_name} is ${status} and hidden from the directory.` })
      setOpen(null); reload()
    } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusy(null)
  }
  const shown = data.filter(p => inFilter(p, filter))
  const count = (f: string) => data.filter(p => inFilter(p, f)).length

  const actions = (p: Profile) => (
    <>
      {p.status !== 'approved' && p.email_confirmed !== false && <Button variant="primary" icon={busy === p.id ? <Loader2 className="rbtn-spin" /> : <Check />} disabled={busy === p.id} onClick={() => setStatus(p, 'approved')}>Approve</Button>}
      {p.status === 'approved' && <Button variant="outline" disabled={busy === p.id} onClick={() => setStatus(p, 'suspended')}>Suspend</Button>}
      {p.status === 'pending' && <Button variant="danger" icon={<X />} disabled={busy === p.id} onClick={() => setStatus(p, 'rejected')}>Reject</Button>}
    </>
  )

  return (
    <div>
      <Header title="Lawyer Directory" sub="Lawyers who registered on the website. A registration shows under Pending once the lawyer confirms their email; only approved lawyers appear in Explore › Lawyer Directory." />
      <Notice flash={flash} onClose={() => setFlash(null)} />
      <div className="cms-toolbar"><div className="cms-tabs" role="tablist">
        {PROFILE_FILTERS.map(f => <button key={f} type="button" role="tab" aria-selected={filter === f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{FILTER_LABEL[f] || f[0].toUpperCase() + f.slice(1)} <span>{count(f)}</span></button>)}
      </div></div>
      {loading ? <LoadingList /> : error ? <LoadError text={error} onRetry={retry} /> : shown.length === 0 ? (
        <div className="cms-empty"><p>{filter === 'unconfirmed' ? 'No registrations are waiting for email confirmation.' : `No ${filter === 'all' ? '' : filter} registrations.`}</p></div>
      ) : shown.map(p => (
        <div key={p.id} style={S.card} className="cms-row">
          {p.profile_photo_url ? <img className="cms-row__thumb" src={p.profile_photo_url} alt="" /> : <div className="cms-row__thumb cms-row__thumb--empty">{(p.full_name || '?').charAt(0)}</div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontWeight: 700, color: '#0d3d1e' }}>{p.full_name || '(no name)'}</span>
              <span style={S.badge(p.status === 'approved' ? 'approved' : p.status === 'pending' ? 'pending' : 'draft')}>{p.status}</span>
              {p.status === 'pending' && p.email_confirmed === false && <span style={S.badge('draft')}>email not confirmed</span>}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#777' }}>{[p.specialization, p.city, p.experience_years ? `${p.experience_years} yrs` : ''].filter(Boolean).join(' · ')}</div>
            <div style={{ fontSize: '0.78rem', color: '#999' }}>{[p.bar_council, p.bar_number && `Bar No. ${p.bar_number}`, `registered ${fmtDate(p.created_at)}`].filter(Boolean).join(' · ')}</div>
          </div>
          <div className="cms-row__actions">
            <Button variant="outline" icon={<Eye />} onClick={() => setOpen(p)}>View</Button>
            {actions(p)}
          </div>
        </div>
      ))}
      {open && (
        <div style={S.modal} onClick={() => setOpen(null)}>
          <div style={{ ...S.modalBox, maxWidth: 720, maxHeight: '90vh', overflowY: 'auto' }} className="cms-profile" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Registration of ${open.full_name || 'lawyer'}`}>
            <div className="cms-profile__head">
              {open.profile_photo_url ? <a href={open.profile_photo_url} target="_blank" rel="noopener noreferrer"><img className="cms-profile__photo" src={open.profile_photo_url} alt={`Photo of ${open.full_name || 'lawyer'}`} /></a> : <div className="cms-profile__photo cms-row__thumb--empty">{(open.full_name || '?').charAt(0)}</div>}
              <div>
                <h3 style={{ fontFamily: 'Georgia,serif', color: '#0d3d1e', marginBottom: 6 }}>{open.full_name || '(no name)'}</h3>
                <span style={S.badge(open.status === 'approved' ? 'approved' : open.status === 'pending' ? 'pending' : 'draft')}>{open.status}</span>
                {open.status === 'pending' && open.email_confirmed === false && <span style={{ ...S.badge('draft'), marginLeft: 6 }}>email not confirmed</span>}
              </div>
            </div>
            {profileGroups(open).map(g => (
              <section key={g.title} className="cms-profile__group">
                <h4>{g.title}</h4>
                <dl>{g.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v === null || v === undefined || v === '' ? <span className="cms-profile__empty">Not given</span> : v}</dd></div>)}</dl>
              </section>
            ))}
            <section className="cms-profile__group"><h4>About</h4>
              {open.bio ? <p className="cms-profile__bio">{open.bio}</p> : <p className="cms-profile__empty">Not given</p>}
            </section>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20, flexWrap: 'wrap' }}>
              {actions(open)}
              <Button variant="outline" onClick={() => setOpen(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Chatbot settings ─────────────────────────────────────────────────────────
interface ChatSettings { enabled: boolean; welcome_message: string | null }

export function ChatbotSection({ token }: { token: string }) {
  const { data, loading, error, retry } = useAdminData<ChatSettings>(token, '/api/chatbot-settings', { enabled: true, welcome_message: '' })
  const [draft, setDraft] = useState<ChatSettings | null>(null)
  const [flash, setFlash] = useState<Flash>(null)
  const [saving, setSaving] = useState(false)
  const form = draft ?? data
  const save = async () => {
    setSaving(true); setFlash(null)
    try {
      const saved = await adminFetch<ChatSettings>(token, '/api/chatbot-settings', { method: 'PUT', body: { enabled: form.enabled, welcome_message: form.welcome_message || '' } })
      setDraft(saved); setFlash({ kind: 'ok', text: saved.enabled ? 'Saved. The chat assistant is on for visitors.' : 'Saved. The chat assistant is hidden from visitors.' })
    } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setSaving(false)
  }
  return (
    <div>
      <Header title="Chat Assistant" sub="The “Ask RAI AI” chat button shown at the bottom of every page" />
      <Notice flash={flash} onClose={() => setFlash(null)} />
      {loading ? <LoadingList /> : error ? <LoadError text={error} onRetry={retry} /> : (
        <form style={{ ...S.panel, maxWidth: 640 }} onSubmit={e => { e.preventDefault(); save() }}>
          <Field label="Show the chat assistant on the website">
            <label className="cms-switch cms-switch--lg">
              <input type="checkbox" checked={form.enabled} onChange={e => setDraft({ ...form, enabled: e.target.checked })} />
              <span /> <b style={{ marginLeft: 52, fontSize: '0.85rem', color: form.enabled ? '#16a34a' : '#888' }}>{form.enabled ? 'On' : 'Off'}</b>
            </label>
          </Field>
          <Field label="Welcome message" hint={`${(form.welcome_message || '').length}/500. The first message visitors see when they open the chat. Wrap words in **double stars** for bold. Leave empty to keep the built-in greeting.`}>
            <textarea style={{ ...S.inp, resize: 'vertical' }} rows={5} maxLength={500} placeholder="Built-in greeting: Asalam o Alaikum! Main RAI AI hoon…" value={form.welcome_message || ''} onChange={e => setDraft({ ...form, welcome_message: e.target.value })} />
          </Field>
          <Button type="submit" variant="primary" icon={saving ? <Loader2 className="rbtn-spin" /> : <Save />} disabled={saving}>{saving ? 'Saving...' : 'Save settings'}</Button>
        </form>
      )}
    </div>
  )
}
