// Small building blocks shared by the admin CMS screens.
import { useRef, useState, type ReactNode } from 'react'
import { Upload, Loader2, Trash2, CircleAlert, CircleCheck, Search, FileText, X } from 'lucide-react'
import Button from '../../components/ui/Button'
import { S } from './styles'
import { uploadMedia, IMAGE_TYPES, PDF_TYPES, VIDEO_TYPES } from './api'

export type Flash = { kind: 'ok' | 'err'; text: string } | null

export function Notice({ flash, onClose }: { flash: Flash; onClose?: () => void }) {
  if (!flash) return null
  const ok = flash.kind === 'ok'
  return (
    <div role={ok ? 'status' : 'alert'} className={`cms-notice cms-notice--${flash.kind}`}>
      {ok ? <CircleCheck size={16} /> : <CircleAlert size={16} />}
      <span>{flash.text}</span>
      {onClose && <button type="button" aria-label="Dismiss" onClick={onClose}><X size={14} /></button>}
    </div>
  )
}

export function FieldError({ text }: { text?: string }) {
  return text ? <div className="cms-field-error">{text}</div> : null
}

export function Field({ label, required, hint, error, children }: { label: string; required?: boolean; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div style={S.grp} className={error ? 'cms-field cms-field--invalid' : 'cms-field'}>
      <label style={S.lbl}>{label}{required && <span style={{ color: '#dc2626' }}> *</span>}</label>
      {children}
      {hint && <div style={S.hint}>{hint}</div>}
      <FieldError text={error} />
    </div>
  )
}

const isFuture = (iso?: string | null) => !!iso && new Date(iso).getTime() > Date.now()

export function StatusBadge({ published, scheduledFor }: { published: boolean; scheduledFor?: string | null }) {
  const scheduled = published && isFuture(scheduledFor)
  const key = scheduled ? 'pending' : published ? 'published' : 'draft'
  return <span style={S.badge(key)}>{scheduled ? 'Scheduled' : published ? 'Published' : 'Draft'}</span>
}

export type StatusFilter = 'all' | 'published' | 'draft'

export function ListToolbar({ query, setQuery, status, setStatus, counts }: {
  query: string; setQuery: (v: string) => void; status: StatusFilter; setStatus: (v: StatusFilter) => void
  counts: Record<StatusFilter, number>
}) {
  return (
    <div className="cms-toolbar">
      <div className="cms-search">
        <Search size={15} />
        <input placeholder="Search..." value={query} onChange={e => setQuery(e.target.value)} aria-label="Search" />
      </div>
      <div className="cms-tabs" role="tablist">
        {(['all', 'published', 'draft'] as const).map(s => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={status === s ? 'active' : ''} onClick={() => setStatus(s)}>
            {s === 'all' ? 'All' : s === 'published' ? 'Published' : 'Drafts'} <span>{counts[s]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function ConfirmDelete({ name, onCancel, onConfirm, busy, text }: { name: string; onCancel: () => void; onConfirm: () => void; busy: boolean; text?: string }) {
  return (
    <div style={S.modal} onClick={onCancel}>
      <div style={S.modalBox} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="cms-del-title">
        <h3 id="cms-del-title" style={{ fontFamily: 'Georgia,serif', color: '#0d3d1e', marginBottom: 8 }}>Delete “{name}”?</h3>
        <p style={{ color: '#666', fontSize: '0.88rem', marginBottom: 20 }}>{text || 'It will be removed from the website straight away. This cannot be undone.'}</p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
          <Button variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
          <Button variant="danger" icon={busy ? <Loader2 className="rbtn-spin" /> : <Trash2 />} onClick={onConfirm} disabled={busy}>{busy ? 'Deleting...' : 'Delete'}</Button>
        </div>
      </div>
    </div>
  )
}

export function LoadingList() {
  return <div className="cms-loading">{[1, 2, 3].map(i => <div key={i} className="cms-skeleton" />)}</div>
}

export function LoadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div className="cms-empty">
      <CircleAlert size={28} color="#dc2626" />
      <p style={{ color: '#dc2626', fontWeight: 700 }}>Could not load this section</p>
      <p>{text}</p>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  )
}

export type MediaKind = 'image' | 'pdf' | 'video' | 'image-or-pdf'

const ACCEPT: Record<MediaKind, string> = { image: IMAGE_TYPES, pdf: PDF_TYPES, video: VIDEO_TYPES, 'image-or-pdf': `${IMAGE_TYPES},${PDF_TYPES}` }

/** URL field with an Upload button (stores the file via /api/upload: Cloudflare R2 for PDFs, else Supabase Storage). */
export function MediaInput({ value, onChange, folder, token, kind = 'image', invalid, onUploaded }: {
  value: string; onChange: (url: string) => void; folder: string; token: string; kind?: MediaKind; invalid?: boolean
  onUploaded?: (info: { url: string; type: string; name: string; size?: number }, file: File) => void | Promise<void>
}) {
  const [uploading, setUploading] = useState(false)
  const [err, setErr] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  const handle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    setUploading(true); setErr('')
    try { const info = await uploadMedia(token, file, folder); onChange(info.url); await onUploaded?.(info, file) }
    catch (ex) { setErr((ex as Error).message || 'Upload failed') }
    finally { setUploading(false) }
  }
  const isPdf = /\.pdf($|\?)/i.test(value)
  const isVideo = /\.(mp4|webm|mov|ogv)($|\?)/i.test(value)
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input style={{ ...S.inp, flex: 1, ...(invalid ? { borderColor: '#dc2626' } : {}) }} placeholder="https://... or upload" value={value} onChange={e => onChange(e.target.value)} />
        <Button variant="outline" disabled={uploading} icon={uploading ? <Loader2 className="rbtn-spin" /> : <Upload />} onClick={() => ref.current?.click()}>
          {uploading ? 'Uploading...' : 'Upload'}
        </Button>
        {value && <button type="button" className="cms-icon-btn" title="Remove" aria-label="Remove file" onClick={() => onChange('')}><X size={16} /></button>}
        <input ref={ref} type="file" accept={ACCEPT[kind]} hidden onChange={handle} />
      </div>
      {err && <div className="cms-field-error">{err}</div>}
      {value && (isPdf
        ? <a href={value} target="_blank" rel="noopener noreferrer" className="cms-file-chip"><FileText size={14} /> Open PDF</a>
        : isVideo ? <video src={value} controls preload="metadata" style={S.imgPrev} />
          : <img src={value} alt="" style={S.imgPrev} onError={e => ((e.target as HTMLImageElement).style.display = 'none')} onLoad={e => ((e.target as HTMLImageElement).style.display = '')} />)}
    </div>
  )
}

/** Comma/Enter separated tag chips. */
export function TagInput({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const [draft, setDraft] = useState('')
  const add = (raw: string) => {
    const next = raw.split(',').map(t => t.trim()).filter(Boolean)
    if (next.length) onChange([...new Set([...value, ...next])].slice(0, 20))
    setDraft('')
  }
  return (
    <div className="cms-tags">
      {value.map(t => (
        <span key={t} className="cms-tag">{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter(x => x !== t))}><X size={12} /></button></span>
      ))}
      <input value={draft} placeholder={value.length ? '' : 'Type a tag and press Enter'} onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(draft) } if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1)) }}
        onBlur={() => draft && add(draft)} aria-label="Add tag" />
    </div>
  )
}
