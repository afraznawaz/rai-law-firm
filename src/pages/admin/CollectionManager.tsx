/* eslint-disable @typescript-eslint/no-explicit-any -- items and forms are driven by per-section field configs */
// Admin screen for simple collections: Memberships, Case Records, Certificate
// Gallery, News & Events. Fields come from a config so each section stays small.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Plus, Pencil, Trash2, Eye, EyeOff, Save, Send, Loader2, ArrowUp, ArrowDown, Image as ImageIcon, FileText } from 'lucide-react'
import Button from '../../components/ui/Button'
import { S } from './styles'
import { cmsApi, ApiError } from './api'
import { Notice, Field, StatusBadge, ListToolbar, ConfirmDelete, LoadingList, LoadError, MediaInput, type Flash, type StatusFilter, type MediaKind } from './ui'

export type Item = { id: number; published: boolean; sort_order?: number; created_at: string; [k: string]: any }

export interface FieldDef {
  name: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'date' | 'media' | 'suggest' | 'color' | 'url'
  required?: boolean
  options?: { value: string; label: string }[]
  media?: MediaKind
  hint?: string
  max?: number
  side?: boolean
  /** When a file is uploaded into this field, also set these fields. */
  onUpload?: (info: { url: string; type: string; name: string; size?: number }) => Record<string, string>
  /** Async work after an upload (e.g. a cover made from a PDF); returns fields to set. */
  afterUpload?: (ctx: { info: { url: string; type: string; name: string; size?: number }; file: File; token: string; form: Record<string, any> }) => Promise<Record<string, any>>
}

export interface CollectionConfig {
  title: string
  noun: string
  path: string
  folder: string
  publicHint: string
  fields: FieldDef[]
  defaults: Record<string, any>
  ordered?: boolean
  /** hidden fields filled by uploads (e.g. file_type) that are saved too */
  extra?: string[]
  /** at least one of these must be set */
  requireOneOf?: [string[], string]
  card: (item: Item) => { title: string; lines: string[]; image?: string; file?: string; tag?: string; color?: string }
  /** work done once after the list is first shown; return true to refresh the list */
  afterLoad?: (items: Item[], token: string) => Promise<boolean>
  /** list rows without a picture column (e.g. FAQ) */
  noThumb?: boolean
}

export default function CollectionManager({ token, config }: { token: string; config: CollectionConfig }) {
  const api = useMemo(() => cmsApi<Item>(token, config.path), [token, config.path])
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState('')
  const [flash, setFlash] = useState<Flash>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [form, setForm] = useState<Record<string, any> | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState<'draft' | 'publish' | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [del, setDel] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [round, setRound] = useState(0) // redraws the pictures after covers were made

  // Re-read the list after a change (no loading skeleton).
  const load = async () => {
    try { setItems(await api.list()); setLoadErr('') } catch (e) { setLoadErr((e as Error).message) }
  }
  const retry = () => { setLoading(true); load().finally(() => setLoading(false)) }
  useEffect(() => {
    let alive = true
    api.list()
      .then(async d => {
        if (!alive) return
        setItems(d); setLoading(false)
        if (await config.afterLoad?.(d, token) && alive) setRound(n => n + 1)
      })
      .catch((e: Error) => { if (alive) setLoadErr(e.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [api, config, token])

  const set = (k: string, v: any) => {
    setForm(f => (f ? { ...f, [k]: v } : f))
    if (errors[k]) setErrors(e => { const n = { ...e }; delete n[k]; return n })
  }

  const open = (item?: Item) => {
    const base: Record<string, any> = { ...config.defaults }
    if (!item && config.ordered) base.sort_order = items.reduce((m, i) => Math.max(m, i.sort_order || 0), 0) + 1
    const f: Record<string, any> = item ? { ...item } : base
    for (const fd of config.fields) if (f[fd.name] == null) f[fd.name] = ''
    setForm(f); setErrors({}); setFlash(null); window.scrollTo({ top: 0 })
  }

  const validateForm = (f: Record<string, any>) => {
    const e: Record<string, string> = {}
    for (const fd of config.fields) {
      const v = String(f[fd.name] ?? '').trim()
      if (fd.required && !v) e[fd.name] = `${fd.label} is required`
      else if (fd.type === 'media' && v && !/^(https?:\/\/\S+|\/\S*)$/i.test(v)) e[fd.name] = 'Enter a valid link or upload a file'
      else if (fd.type === 'url' && v && !/^https?:\/\/\S+$/i.test(v)) e[fd.name] = 'Enter a full link starting with https://'
      else if (fd.type === 'color' && v && !/^#[0-9a-f]{6}$/i.test(v)) e[fd.name] = 'Pick a colour'
      else if (fd.max && v.length > fd.max) e[fd.name] = `${fd.label} must be ${fd.max} characters or fewer`
    }
    if (config.requireOneOf) {
      const [cols, msg] = config.requireOneOf
      if (!cols.some(c => String(f[c] || '').trim())) e[cols[0]] = msg
    }
    return e
  }

  const save = async (publish: boolean) => {
    if (!form) return
    const errs = validateForm(form)
    setErrors(errs)
    if (Object.keys(errs).length) { setFlash({ kind: 'err', text: 'Please fix the highlighted fields.' }); return }
    setSaving(publish ? 'publish' : 'draft'); setFlash(null)
    const body: Record<string, any> = { published: publish }
    for (const fd of config.fields) body[fd.name] = typeof form[fd.name] === 'string' ? form[fd.name].trim() : form[fd.name]
    for (const k of config.extra || []) if (form[k] != null) body[k] = form[k]
    if (config.ordered) body.sort_order = Number(form.sort_order) || 0
    try {
      const saved = form.id ? await api.update(form.id, body) : await api.create(body)
      setForm({ ...saved })
      setFlash({ kind: 'ok', text: publish ? 'Published. It is now live on the website.' : 'Saved as hidden. It is not shown on the website.' })
      load()
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields)
      setFlash({ kind: 'err', text: (e as Error).message })
    }
    setSaving(null)
  }

  const togglePublish = async (it: Item) => {
    setBusyId(it.id); setFlash(null)
    try { await api.update(it.id, { published: !it.published }); await load(); setFlash({ kind: 'ok', text: it.published ? 'Hidden from the website.' : 'Published on the website.' }) }
    catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusyId(null)
  }

  const move = async (index: number, dir: -1 | 1) => {
    const a = items[index], b = items[index + dir]
    if (!a || !b) return
    setBusyId(a.id)
    try {
      // give every row a distinct position first so swapping always changes the order
      const pos = items.map((it, i) => ({ it, n: i + 1 }))
      const updates = pos.filter(({ it, n }) => it.sort_order !== n && it.id !== a.id && it.id !== b.id).map(({ it, n }) => api.update(it.id, { sort_order: n }))
      await Promise.all([...updates, api.update(a.id, { sort_order: index + 1 + dir }), api.update(b.id, { sort_order: index + 1 })])
      await load()
    } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusyId(null)
  }

  const remove = async () => {
    if (!del) return
    setDeleting(true)
    try { await api.remove(del.id); setFlash({ kind: 'ok', text: 'Deleted.' }); setDel(null); if (form?.id === del.id) setForm(null); await load() }
    catch (e) { setFlash({ kind: 'err', text: (e as Error).message }); setDel(null) }
    setDeleting(false)
  }

  const input = (fd: FieldDef) => {
    const v = form?.[fd.name] ?? ''
    const invalid = !!errors[fd.name]
    const st = { ...S.inp, ...(invalid ? { borderColor: '#dc2626' } : {}) }
    switch (fd.type) {
      case 'textarea': return <textarea style={{ ...st, resize: 'vertical' }} rows={5} maxLength={fd.max} value={v} onChange={e => set(fd.name, e.target.value)} />
      case 'select': return <select style={st} value={v} onChange={e => set(fd.name, e.target.value)}>{!fd.required && <option value="">None</option>}{fd.options!.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      case 'date': return <input style={st} type="date" value={v} onChange={e => set(fd.name, e.target.value)} />
      case 'url': return <input style={st} type="url" inputMode="url" placeholder="https://" value={v} maxLength={fd.max} onChange={e => set(fd.name, e.target.value)} />
      case 'color': return <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="color" aria-label={fd.label} value={v || '#1a5276'} onChange={e => set(fd.name, e.target.value)} style={{ width: 44, height: 36, border: '1.5px solid #ddd', borderRadius: 6, padding: 2, background: '#fff' }} /><input style={st} value={v} maxLength={7} onChange={e => set(fd.name, e.target.value)} /></div>
      case 'suggest': {
        const opts = [...new Set([...(fd.options || []).map(o => o.value), ...items.map(i => i[fd.name]).filter(Boolean)])]
        return <><input style={st} list={`${config.folder}-${fd.name}`} value={v} maxLength={fd.max} onChange={e => set(fd.name, e.target.value)} /><datalist id={`${config.folder}-${fd.name}`}>{opts.map(o => <option key={o} value={o} />)}</datalist></>
      }
      case 'media': return <MediaInput value={v} onChange={url => set(fd.name, url)} folder={config.folder} token={token} kind={fd.media} invalid={invalid}
        onUploaded={async (info, file) => {
          if (fd.onUpload) setForm(f => (f ? { ...f, ...fd.onUpload!(info), [fd.name]: info.url } : f))
          if (fd.afterUpload && form) {
            try { const more = await fd.afterUpload({ info, file, token, form }); setForm(f => (f ? { ...f, ...more } : f)) }
            catch (e) { setFlash({ kind: 'err', text: `Uploaded, but ${(e as Error).message || 'the extra step failed'}` }) }
          }
        }} />
      default: return <input style={st} value={v} maxLength={fd.max} onChange={e => set(fd.name, e.target.value)} />
    }
  }

  if (form) {
    const main = config.fields.filter(f => !f.side), side = config.fields.filter(f => f.side)
    return (
      <div>
        <div style={S.hdr} className="cms-hdr">
          <div><h1 style={S.hTitle}>{form.id ? `Edit ${config.noun}` : `Add ${config.noun}`}</h1><p style={S.hSub}>{config.publicHint}</p></div>
          <Button variant="outline" icon={<ArrowLeft />} onClick={() => setForm(null)}>Back</Button>
        </div>
        <Notice flash={flash} onClose={() => setFlash(null)} />
        <form onSubmit={e => { e.preventDefault(); save(true) }} noValidate>
          <div style={S.grid2} className="cms-form-grid">
            <div style={S.panel}>{main.map(fd => <Field key={fd.name} label={fd.label} required={fd.required} hint={fd.hint} error={errors[fd.name]}>{input(fd)}</Field>)}</div>
            <div style={S.panel}>
              <h3 className="cms-panel-title">Details</h3>
              {form.id && <div style={{ marginBottom: 12 }}><StatusBadge published={!!form.published} /></div>}
              {side.map(fd => <Field key={fd.name} label={fd.label} required={fd.required} hint={fd.hint} error={errors[fd.name]}>{input(fd)}</Field>)}
              {config.ordered && <Field label="Display order" hint="Lower numbers are shown first" error={errors.sort_order}><input style={S.inp} type="number" min={0} value={form.sort_order ?? 0} onChange={e => set('sort_order', e.target.value)} /></Field>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Button type="submit" variant="primary" fullWidth disabled={!!saving} icon={saving === 'publish' ? <Loader2 className="rbtn-spin" /> : <Send />}>{saving === 'publish' ? 'Publishing...' : form.id && form.published ? 'Update' : 'Publish'}</Button>
                <Button variant="outline" fullWidth disabled={!!saving} onClick={() => save(false)} icon={saving === 'draft' ? <Loader2 className="rbtn-spin" /> : <Save />}>{saving === 'draft' ? 'Saving...' : form.id && form.published ? 'Hide & save' : 'Save hidden'}</Button>
              </div>
            </div>
          </div>
        </form>
      </div>
    )
  }

  const q = query.trim().toLowerCase()
  const counts = { all: items.length, published: items.filter(i => i.published).length, draft: items.filter(i => !i.published).length }
  const filtering = !!q || status !== 'all'
  const shown = items.filter(i => (status === 'all' || (status === 'published') === i.published) &&
    (!q || config.fields.some(f => String(i[f.name] ?? '').toLowerCase().includes(q))))

  return (
    <div>
      <div style={S.hdr} className="cms-hdr">
        <div><h1 style={S.hTitle}>{config.title}</h1><p style={S.hSub}>{config.publicHint}</p></div>
        <Button variant="primary" icon={<Plus />} onClick={() => open()}>Add {config.noun}</Button>
      </div>
      <Notice flash={flash} onClose={() => setFlash(null)} />
      <ListToolbar query={query} setQuery={setQuery} status={status} setStatus={setStatus} counts={counts} />
      {loading ? <LoadingList /> : loadErr ? <LoadError text={loadErr} onRetry={retry} /> : shown.length === 0 ? (
        <div className="cms-empty"><p>{items.length ? 'Nothing matches this filter.' : `No ${config.noun}s yet.`}</p>{!items.length && <Button variant="primary" icon={<Plus />} onClick={() => open()}>Add the first one</Button>}</div>
      ) : shown.map(it => {
        const c = config.card(it)
        const idx = items.indexOf(it)
        return (
          <div key={it.id} style={S.card} className="cms-row">
            {config.noThumb ? null : c.color ? <div className="cms-row__thumb" style={{ background: c.color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem' }}>{c.title.slice(0, 5)}</div> : c.image ? <img key={round} className="cms-row__thumb" src={c.image} alt="" onError={e => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
              : <div className="cms-row__thumb cms-row__thumb--empty">{c.file ? <FileText size={20} /> : <ImageIcon size={20} />}</div>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}><StatusBadge published={it.published} />{c.tag && <span style={S.tag}>{c.tag}</span>}</div>
              <div style={{ fontFamily: 'Georgia,serif', fontWeight: 700, color: '#0d3d1e', marginBottom: 4 }}>{c.title}</div>
              {c.lines.filter(Boolean).map((l, i) => <div key={i} style={{ fontSize: '0.78rem', color: '#888' }}>{l}</div>)}
            </div>
            <div className="cms-row__actions">
              {config.ordered && !filtering && (
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="cms-icon-btn" title="Move up" aria-label="Move up" disabled={idx === 0 || busyId !== null} onClick={() => move(idx, -1)}><ArrowUp size={16} /></button>
                  <button type="button" className="cms-icon-btn" title="Move down" aria-label="Move down" disabled={idx === items.length - 1 || busyId !== null} onClick={() => move(idx, 1)}><ArrowDown size={16} /></button>
                </div>
              )}
              <Button variant="secondary" icon={<Pencil />} onClick={() => open(it)}>Edit</Button>
              <Button variant="outline" disabled={busyId === it.id} icon={busyId === it.id ? <Loader2 className="rbtn-spin" /> : it.published ? <EyeOff /> : <Eye />} onClick={() => togglePublish(it)}>{it.published ? 'Unpublish' : 'Publish'}</Button>
              <Button variant="danger" icon={<Trash2 />} onClick={() => setDel(it)}>Delete</Button>
            </div>
          </div>
        )
      })}
      {del && <ConfirmDelete name={config.card(del).title} busy={deleting} onCancel={() => setDel(null)} onConfirm={remove} />}
    </div>
  )
}
