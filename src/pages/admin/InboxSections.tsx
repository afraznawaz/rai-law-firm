// Admin › Clients: contact form messages, and the comments readers leave under articles.
import { useState } from 'react'
import { ExternalLink, Mail, Phone, Trash2 } from 'lucide-react'
import Button from '../../components/ui/Button'
import { S } from './styles'
import { adminFetch } from './api'
import { ConfirmDelete, LoadError, LoadingList, Notice, type Flash } from './ui'
import { fmtDate, Header, useAdminData } from './shared'

export interface Message { id: number; name: string; email: string | null; phone: string; subject: string | null; message: string; read: boolean; created_at: string }

export function MessagesSection({ token, onRead }: { token: string; onRead: () => void }) {
  const { data: msgs, loading, error, reload, retry } = useAdminData<Message[]>(token, '/api/messages', [])
  const [open, setOpen] = useState<Message | null>(null)
  const [del, setDel] = useState<Message | null>(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState<Flash>(null)
  const unread = msgs.filter(m => !m.read).length

  const show = async (m: Message) => {
    setOpen(m)
    if (m.read) return
    try { await adminFetch(token, '/api/messages', { method: 'PUT', body: { id: m.id, read: true } }); reload(); onRead() }
    catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
  }
  const remove = async () => {
    if (!del) return
    setBusy(true); setFlash(null)
    try {
      await adminFetch(token, '/api/messages', { method: 'DELETE', body: { id: del.id } })
      setFlash({ kind: 'ok', text: `The message from ${del.name} was deleted.` }); reload(); onRead()
    } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusy(false); setDel(null)
  }

  return (
    <div>
      <Header title="Messages" sub={<>{msgs.length} total · <span style={{ color: '#ef4444', fontWeight: 700 }}>{unread} unread</span></>} />
      <Notice flash={flash} onClose={() => setFlash(null)} />
      {loading ? <LoadingList /> : error ? <LoadError text={error} onRetry={retry} /> : msgs.length === 0 ? <div className="cms-empty"><p>No messages yet</p></div> : msgs.map(m => (
        <button key={m.id} type="button" onClick={() => show(m)} style={{ ...S.card, display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', borderLeft: m.read ? '3px solid #e8e8e0' : '3px solid #ef4444' }}>
          <div style={S.row}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                {!m.read && <span style={S.unread} />}
                <span style={{ fontWeight: 700, color: '#0d3d1e' }}>{m.name}</span>
                <span style={S.tag}>{m.subject || 'General'}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#666' }}>{[m.email, m.phone].filter(Boolean).join(' · ')}</div>
              <div style={{ fontSize: '0.83rem', color: '#888', marginTop: 4, overflowWrap: 'anywhere' }}>{m.message.length > 100 ? `${m.message.slice(0, 100)}...` : m.message}</div>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#777', whiteSpace: 'nowrap' }}>{fmtDate(m.created_at)}</div>
          </div>
        </button>
      ))}
      {open && !del && (
        <div style={S.modal} onClick={() => setOpen(null)}>
          <div style={{ ...S.modalBox, maxWidth: 540, textAlign: 'left' }} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="cms-msg-title">
            <h3 id="cms-msg-title" style={{ fontFamily: 'Georgia,serif', color: '#0d3d1e', marginBottom: 4 }}>{open.name}</h3>
            <div style={{ fontSize: '0.8rem', color: '#777', marginBottom: 16 }}>{[open.email, open.phone, new Date(open.created_at).toLocaleString('en-PK')].filter(Boolean).join(' · ')}</div>
            <div style={{ marginBottom: 8 }}><span style={S.tag}>{open.subject || 'General'}</span></div>
            <div style={{ background: '#f8f5ef', borderRadius: 8, padding: 16, fontSize: '0.92rem', color: '#333', lineHeight: 1.7, marginBottom: 20, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{open.message}</div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <Button variant="danger" icon={<Trash2 />} onClick={() => { setDel(open); setOpen(null) }}>Delete</Button>
              {open.phone && <Button variant={open.email ? 'outline' : 'primary'} icon={<Phone />} href={`tel:${open.phone}`}>Call</Button>}
              {open.email && <Button variant="primary" icon={<Mail />} href={`mailto:${open.email}`}>Reply</Button>}
              <Button variant="outline" onClick={() => setOpen(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
      {del && <ConfirmDelete name={`Message from ${del.name}`} busy={busy} onCancel={() => setDel(null)} onConfirm={remove} text="The message will be deleted for good. This cannot be undone." />}
    </div>
  )
}

interface ReaderComment { id: number; user_name: string | null; comment: string; created_at: string; article_title?: string; article_path?: string }

export function CommentsSection({ token }: { token: string }) {
  const { data, loading, error, reload, retry } = useAdminData<ReaderComment[]>(token, '/api/comments', [])
  const [del, setDel] = useState<ReaderComment | null>(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState<Flash>(null)

  const remove = async () => {
    if (!del) return
    setBusy(true); setFlash(null)
    try {
      await adminFetch(token, '/api/comments', { method: 'DELETE', body: { id: del.id } })
      setFlash({ kind: 'ok', text: 'The comment was deleted and no longer shows on the website.' }); reload()
    } catch (e) { setFlash({ kind: 'err', text: (e as Error).message }) }
    setBusy(false); setDel(null)
  }

  return (
    <div>
      <Header title="Comments" sub="Comments that signed-in readers left under blogs and legal articles. They show on the website straight away; delete any that should not be there." />
      <Notice flash={flash} onClose={() => setFlash(null)} />
      {loading ? <LoadingList /> : error ? <LoadError text={error} onRetry={retry} /> : data.length === 0 ? <div className="cms-empty"><p>No comments yet</p></div> : data.map(c => (
        <div key={c.id} style={S.card} className="cms-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 4 }}><span style={{ fontWeight: 700, color: '#0d3d1e' }}>{c.user_name || 'User'}</span> <span style={{ fontSize: '0.78rem', color: '#777' }}>{fmtDate(c.created_at)}</span></div>
            <p style={{ fontSize: '0.88rem', color: '#444', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{c.comment}</p>
            <p style={{ fontSize: '0.78rem', color: '#777', marginTop: 6 }}>
              {c.article_path ? <a href={c.article_path} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>{c.article_title} <ExternalLink size={12} aria-hidden="true" /></a> : 'On an article that has been deleted'}
            </p>
          </div>
          <div className="cms-row__actions"><Button variant="danger" icon={<Trash2 />} onClick={() => setDel(c)}>Delete</Button></div>
        </div>
      ))}
      {del && <ConfirmDelete name={`Comment by ${del.user_name || 'User'}`} busy={busy} onCancel={() => setDel(null)} onConfirm={remove} />}
    </div>
  )
}
