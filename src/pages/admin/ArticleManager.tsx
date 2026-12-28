// Admin screen for Blogs and Legal Articles: list, rich editor, publish/unpublish, delete.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Plus, Pencil, Trash2, Eye, EyeOff, Save, Send, Loader2, ExternalLink, Image as ImageIcon, Video, Tag, X } from 'lucide-react'
import Button from '../../components/ui/Button'
import RichTextEditor from '../../components/RichTextEditor'
import { type ArticleRecord, type SocialLink, SOCIAL_PLATFORMS, slugify, legacyTextToHtml, formatDate, articleDate, toLocalInput } from '../../lib/cms'
import { S } from './styles'
import { cmsApi, uploadMedia, ApiError } from './api'
import { Notice, Field, StatusBadge, ListToolbar, ConfirmDelete, LoadingList, LoadError, MediaInput, TagInput, type Flash, type StatusFilter } from './ui'

export interface ArticleManagerConfig {
  title: string          // "Blog Posts"
  noun: string           // "post"
  path: string           // "/api/blog"
  publicPath: string     // "/blog/" (+ slug)
  folder: string         // upload folder
  categories: string[]
}

type Form = Omit<ArticleRecord, 'id' | 'created_at' | 'views'> & { id?: number; created_at?: string }

const DEFAULT_AUTHOR = { author: 'Rai Afraz Nawaz Kharal', author_title: 'Advocate High Court, Rai & Associates' }

const emptyForm = (category: string): Form => ({
  title: '', slug: '', category, excerpt: '', content: '', content_format: 'html', cover_image: '', video_url: '',
  ...DEFAULT_AUTHOR, author_bio: '', author_image: '', tags: [], published: false, published_at: '',
  seo_title: '', seo_description: '', seo_keywords: '', og_image: '', social_links: [],
})

function toForm(a: ArticleRecord): Form {
  return {
    ...a,
    content: a.content_format === 'html' ? a.content || '' : legacyTextToHtml(a.content || ''),
    content_format: 'html',
    cover_image: a.cover_image || a.image_url || '', video_url: a.video_url || '',
    author_title: a.author_title || '', author_bio: a.author_bio || '', author_image: a.author_image || '',
    tags: a.tags || [], published_at: a.published_at || '', seo_title: a.seo_title || '', seo_description: a.seo_description || '',
    seo_keywords: a.seo_keywords || '', og_image: a.og_image || '', social_links: a.social_links || [],
  }
}

const URL_OK = /^(https?:\/\/\S+|\/\S*)$/i

function validateForm(f: Form): Record<string, string> {
  const e: Record<string, string> = {}
  if (!f.title.trim()) e.title = 'Title is required'
  if (f.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.slug)) e.slug = 'Use lowercase letters, numbers and single dashes'
  if (!f.category.trim()) e.category = 'Category is required'
  if (!f.excerpt.trim()) e.excerpt = 'Summary is required'
  if (!f.author.trim()) e.author = 'Author is required'
  const text = f.content.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()
  if (!text && !/<(img|iframe|video)\b/i.test(f.content)) e.content = 'Write the article content'
  for (const k of ['cover_image', 'video_url', 'author_image', 'og_image'] as const) if (f[k] && !URL_OK.test(String(f[k]))) e[k] = 'Enter a valid link'
  if ((f.social_links || []).some(l => l.url && !/^https?:\/\/\S+$/i.test(l.url))) e.social_links = 'Every social link must start with https://'
  if ((f.seo_description || '').length > 320) e.seo_description = 'Keep the meta description under 320 characters'
  return e
}

export default function ArticleManager({ token, config }: { token: string; config: ArticleManagerConfig }) {
  const api = useMemo(() => cmsApi<ArticleRecord>(token, config.path), [token, config.path])
  const [items, setItems] = useState<ArticleRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState('')
  const [flash, setFlash] = useState<Flash>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [form, setForm] = useState<Form | null>(null)
  const [docKey, setDocKey] = useState(0)
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<'draft' | 'publish' | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [del, setDel] = useState<ArticleRecord | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [dateTouched, setDateTouched] = useState(false)

  // Re-read the list after a change (no loading skeleton).
  const load = async () => {
    try { setItems(await api.list()); setLoadErr('') } catch (e) { setLoadErr((e as Error).message) }
  }
  const retry = () => { setLoading(true); load().finally(() => setLoading(false)) }
  useEffect(() => {
    let alive = true
    api.list()
      .then(d => { if (alive) setItems(d) })
      .catch((e: Error) => { if (alive) setLoadErr(e.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [api])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm(f => (f ? { ...f, [k]: v } : f)); setDirty(true)
    if (errors[k as string]) setErrors(e => { const n = { ...e }; delete n[k as string]; return n })
  }

  const openEditor = (a?: ArticleRecord) => {
    setForm(a ? toForm(a) : emptyForm(config.categories[0] || ''))
    setSlugTouched(!!a); setDateTouched(false); setErrors({}); setDirty(false); setFlash(null); setDocKey(k => k + 1)
    window.scrollTo({ top: 0 })
  }
  const closeEditor = () => {
    if (dirty && !window.confirm('You have unsaved changes. Leave without saving?')) return
    setForm(null); setDirty(false)
  }

  const save = async (publish: boolean) => {
    if (!form) return
    const next = { ...form, published: publish, slug: form.slug || slugify(form.title) }
    const errs = validateForm(next)
    setErrors(errs)
    if (Object.keys(errs).length) { setFlash({ kind: 'err', text: 'Please fix the highlighted fields.' }); return }
    setSaving(publish ? 'publish' : 'draft'); setFlash(null)
    const { id, ...body } = next
    const payload: Partial<ArticleRecord> = { ...body, published_at: body.published_at ? new Date(body.published_at).toISOString() : (id ? null : undefined) }
    if (id && !body.published_at) delete payload.published_at
    // First publish of a draft: date it now, unless a date was picked or it is scheduled ahead.
    const wasPublished = !!items.find(i => i.id === id)?.published
    if (publish && !wasPublished && !dateTouched && !(body.published_at && new Date(body.published_at).getTime() > Date.now())) payload.published_at = 'now' // the server's clock, not this computer's
    try {
      const saved = id ? await api.update(id, payload) : await api.create(payload)
      setForm(toForm(saved)); setDirty(false); setSlugTouched(true)
      const live = saved.published && new Date(articleDate(saved)).getTime() <= Date.now()
      setFlash({ kind: 'ok', text: publish ? (live ? `Published. It is now live on the website.` : `Scheduled for ${formatDate(saved.published_at, 'long')}.`) : 'Draft saved. It is not visible on the website.' })
      load()
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields)
      setFlash({ kind: 'err', text: (e as Error).message })
    }
    setSaving(null)
  }

  const togglePublish = async (a: ArticleRecord) => {
    setBusyId(a.id); setFlash(null)
    try {
      const future = a.published_at && new Date(a.published_at).getTime() > Date.now()
      await api.update(a.id, a.published ? { published: false } : { published: true, ...(future ? {} : { published_at: 'now' }) })
      setFlash({ kind: 'ok', text: a.published ? `“${a.title}” is unpublished and hidden from the website.` : `“${a.title}” is published.` })
      await load()
    } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusyId(null)
  }

  const remove = async () => {
    if (!del) return
    setDeleting(true)
    try { await api.remove(del.id); setFlash({ kind: 'ok', text: `“${del.title}” was deleted.` }); setDel(null); if (form?.id === del.id) setForm(null); await load() }
    catch (e) { setFlash({ kind: 'err', text: (e as Error).message }); setDel(null) }
    setDeleting(false)
  }

  // ── Editor ────────────────────────────────────────────────────────────────
  if (form) {
    const isNew = !form.id
    const seoTitle = form.seo_title || form.title
    const seoDesc = form.seo_description || form.excerpt
    const livePath = `${config.publicPath}${form.slug}`
    const categories = [...new Set([...config.categories, ...items.map(i => i.category).filter(Boolean)])]
    const socials = form.social_links || []
    const setSocial = (i: number, patch: Partial<SocialLink>) => set('social_links', socials.map((s, j) => (j === i ? { ...s, ...patch } : s)))
    return (
      <div>
        <div style={S.hdr} className="cms-hdr">
          <div>
            <h1 style={S.hTitle}>{isNew ? `New ${config.noun}` : `Edit ${config.noun}`}</h1>
            <p style={S.hSub}>{dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : <>Last saved {formatDate(form.updated_at || form.created_at, 'long')} · <StatusBadge published={form.published} scheduledFor={form.published_at} /></>}</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {!isNew && form.published && <Button variant="outline" icon={<ExternalLink />} href={livePath} target="_blank">View on site</Button>}
            <Button variant="outline" icon={<ArrowLeft />} onClick={closeEditor}>Back</Button>
          </div>
        </div>
        <Notice flash={flash} onClose={() => setFlash(null)} />
        <form onSubmit={e => { e.preventDefault(); save(true) }} noValidate>
          <div className="cms-editor-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
              <div style={S.panel}>
                <Field label="Title" required error={errors.title}>
                  <input style={S.inp} className="cms-title-input" value={form.title} placeholder="e.g. How to defend yourself against a false cybercrime allegation"
                    onChange={e => { set('title', e.target.value); if (!slugTouched) setForm(f => f && { ...f, title: e.target.value, slug: slugify(e.target.value) }) }} />
                </Field>
                <Field label="URL slug" error={errors.slug} hint={<>Public link: <code>{window.location.origin}{config.publicPath}{form.slug || 'your-title'}</code></>}>
                  <input style={S.inp} value={form.slug} onChange={e => { setSlugTouched(true); set('slug', e.target.value.toLowerCase()) }} />
                </Field>
                <Field label="Summary" required error={errors.excerpt} hint={`${form.excerpt.length}/600 · shown on the listing cards`}>
                  <textarea style={{ ...S.inp, resize: 'vertical' }} rows={3} maxLength={600} value={form.excerpt} onChange={e => set('excerpt', e.target.value)} />
                </Field>
                <Field label="Featured image" error={errors.cover_image}>
                  <MediaInput value={form.cover_image || ''} onChange={v => set('cover_image', v)} folder={`${config.folder}-covers`} token={token} invalid={!!errors.cover_image} />
                </Field>
              </div>
              <div style={S.panel}>
                <Field label="Content" required error={errors.content} hint="Use headings for sections. Images and videos can be uploaded or embedded from YouTube, Vimeo, Facebook, Instagram or TikTok.">
                  <RichTextEditor docKey={docKey} value={form.content} onChange={v => set('content', v)} invalid={!!errors.content}
                    onUpload={async file => (await uploadMedia(token, file, `${config.folder}-media`)).url} placeholder="Write the article..." />
                </Field>
                <Field label="Featured video (optional)" error={errors.video_url} hint="Shown below the article. Paste a YouTube/Facebook/Vimeo link or upload an MP4.">
                  <MediaInput value={form.video_url || ''} onChange={v => set('video_url', v)} folder={`${config.folder}-media`} token={token} kind="video" invalid={!!errors.video_url} />
                </Field>
              </div>
              <div style={S.panel}>
                <h3 className="cms-panel-title">Search engine & sharing (SEO)</h3>
                <div className="cms-serp">
                  <div className="cms-serp__url">{window.location.host}{config.publicPath}{form.slug || 'your-title'}</div>
                  <div className="cms-serp__title">{seoTitle || 'Article title'}</div>
                  <div className="cms-serp__desc">{(seoDesc || 'Meta description shown by Google.').slice(0, 160)}</div>
                </div>
                <Field label="SEO title" error={errors.seo_title} hint={`${(form.seo_title || '').length}/60 recommended · defaults to the title`}>
                  <input style={S.inp} maxLength={120} value={form.seo_title || ''} onChange={e => set('seo_title', e.target.value)} />
                </Field>
                <Field label="Meta description" error={errors.seo_description} hint={`${(form.seo_description || '').length}/160 recommended · defaults to the summary`}>
                  <textarea style={{ ...S.inp, resize: 'vertical' }} rows={2} maxLength={320} value={form.seo_description || ''} onChange={e => set('seo_description', e.target.value)} />
                </Field>
                <Field label="Focus keywords" error={errors.seo_keywords} hint="Comma separated, e.g. PECA 2016, FIA cybercrime, bail">
                  <input style={S.inp} value={form.seo_keywords || ''} onChange={e => set('seo_keywords', e.target.value)} />
                </Field>
                <Field label="Social share image" error={errors.og_image} hint="Shown when the link is shared on Facebook, WhatsApp, LinkedIn. Defaults to the featured image.">
                  <MediaInput value={form.og_image || ''} onChange={v => set('og_image', v)} folder={`${config.folder}-covers`} token={token} invalid={!!errors.og_image} />
                </Field>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={S.panel}>
                <h3 className="cms-panel-title">Publish</h3>
                <Field label="Publication date" error={errors.published_at} hint="Leave empty to use the time you publish. A future date schedules the post.">
                  <input style={S.inp} type="datetime-local" value={toLocalInput(form.published_at)} onChange={e => { setDateTouched(true); set('published_at', e.target.value) }} />
                </Field>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Button type="submit" variant="primary" fullWidth disabled={!!saving} icon={saving === 'publish' ? <Loader2 className="rbtn-spin" /> : <Send />}>
                    {saving === 'publish' ? 'Publishing...' : form.published && !isNew ? 'Update' : 'Publish'}
                  </Button>
                  <Button variant="outline" fullWidth disabled={!!saving} onClick={() => save(false)} icon={saving === 'draft' ? <Loader2 className="rbtn-spin" /> : <Save />}>
                    {saving === 'draft' ? 'Saving...' : form.published && !isNew ? 'Unpublish & save as draft' : 'Save draft'}
                  </Button>
                </div>
              </div>
              <div style={S.panel}>
                <h3 className="cms-panel-title">Category & tags</h3>
                <Field label="Category" required error={errors.category}>
                  <input style={S.inp} list={`${config.folder}-cats`} value={form.category} onChange={e => set('category', e.target.value)} />
                  <datalist id={`${config.folder}-cats`}>{categories.map(c => <option key={c} value={c} />)}</datalist>
                </Field>
                <Field label="Tags" error={errors.tags}>
                  <TagInput value={form.tags || []} onChange={v => set('tags', v)} />
                </Field>
              </div>
              <div style={S.panel}>
                <h3 className="cms-panel-title">Author</h3>
                <Field label="Name" required error={errors.author}><input style={S.inp} value={form.author} onChange={e => set('author', e.target.value)} /></Field>
                <Field label="Title / designation" error={errors.author_title}><input style={S.inp} value={form.author_title || ''} onChange={e => set('author_title', e.target.value)} /></Field>
                <Field label="Photo" error={errors.author_image}><MediaInput value={form.author_image || ''} onChange={v => set('author_image', v)} folder="authors" token={token} invalid={!!errors.author_image} /></Field>
                <Field label="Short bio" error={errors.author_bio}><textarea style={{ ...S.inp, resize: 'vertical' }} rows={3} maxLength={1000} value={form.author_bio || ''} onChange={e => set('author_bio', e.target.value)} /></Field>
              </div>
              <div style={S.panel}>
                <h3 className="cms-panel-title">Social links</h3>
                <p style={S.hint}>Shown at the end of the article. Leave empty to show the firm’s default social accounts.</p>
                {socials.map((s, i) => (
                  <div key={i} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <select style={{ ...S.inp, width: 120 }} value={s.platform} onChange={e => setSocial(i, { platform: e.target.value as SocialLink['platform'] })}>
                      {SOCIAL_PLATFORMS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                    <input style={{ ...S.inp, flex: 1 }} placeholder="https://" value={s.url} onChange={e => setSocial(i, { url: e.target.value })} />
                    <button type="button" className="cms-icon-btn" aria-label="Remove link" onClick={() => set('social_links', socials.filter((_, j) => j !== i))}><X size={16} /></button>
                  </div>
                ))}
                {errors.social_links && <div className="cms-field-error">{errors.social_links}</div>}
                <div style={{ marginTop: 10 }}>
                  <Button variant="outline" icon={<Plus />} onClick={() => set('social_links', [...socials, { platform: 'facebook', url: '' }])} disabled={socials.length >= 12}>Add link</Button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    )
  }

  // ── List ──────────────────────────────────────────────────────────────────
  const q = query.trim().toLowerCase()
  const counts = { all: items.length, published: items.filter(i => i.published).length, draft: items.filter(i => !i.published).length }
  const shown = items.filter(i => (status === 'all' || (status === 'published') === i.published) &&
    (!q || [i.title, i.category, i.author, ...(i.tags || [])].some(v => (v || '').toLowerCase().includes(q))))

  return (
    <div>
      <div style={S.hdr} className="cms-hdr">
        <div><h1 style={S.hTitle}>{config.title}</h1><p style={S.hSub}>{counts.published} published · {counts.draft} drafts</p></div>
        <Button variant="primary" icon={<Plus />} onClick={() => openEditor()}>New {config.noun}</Button>
      </div>
      <Notice flash={flash} onClose={() => setFlash(null)} />
      <ListToolbar query={query} setQuery={setQuery} status={status} setStatus={setStatus} counts={counts} />
      {loading ? <LoadingList /> : loadErr ? <LoadError text={loadErr} onRetry={retry} /> : shown.length === 0 ? (
        <div className="cms-empty"><p>{items.length ? 'Nothing matches this filter.' : `No ${config.noun}s yet.`}</p>{!items.length && <Button variant="primary" icon={<Plus />} onClick={() => openEditor()}>Write the first one</Button>}</div>
      ) : shown.map(p => (
        <div key={p.id} style={S.card} className="cms-row">
          {(p.cover_image || p.image_url) ? <img className="cms-row__thumb" src={p.cover_image || p.image_url || ''} alt="" /> : <div className="cms-row__thumb cms-row__thumb--empty"><ImageIcon size={20} /></div>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
              <StatusBadge published={p.published} scheduledFor={p.published_at} />
              <span style={S.tag}>{p.category}</span>
              {p.video_url && <span className="cms-meta"><Video size={13} /> Video</span>}
              {!!p.tags?.length && <span className="cms-meta"><Tag size={13} /> {p.tags.length}</span>}
            </div>
            <div style={{ fontFamily: 'Georgia,serif', fontWeight: 700, color: '#0d3d1e', marginBottom: 4 }}>{p.title}</div>
            <div style={{ fontSize: '0.78rem', color: '#888' }}>by {p.author} · {formatDate(articleDate(p))} · {(p.views || 0).toLocaleString()} views</div>
          </div>
          <div className="cms-row__actions">
            <Button variant="secondary" icon={<Pencil />} onClick={() => openEditor(p)}>Edit</Button>
            <Button variant="outline" disabled={busyId === p.id} icon={busyId === p.id ? <Loader2 className="rbtn-spin" /> : p.published ? <EyeOff /> : <Eye />} onClick={() => togglePublish(p)}>
              {p.published ? 'Unpublish' : 'Publish'}
            </Button>
            {p.published && <Button variant="outline" icon={<ExternalLink />} href={`${config.publicPath}${p.slug}`} target="_blank">View</Button>}
            <Button variant="danger" icon={<Trash2 />} onClick={() => setDel(p)}>Delete</Button>
          </div>
        </div>
      ))}
      {del && <ConfirmDelete name={del.title} busy={deleting} onCancel={() => setDel(null)} onConfirm={remove} />}
    </div>
  )
}
