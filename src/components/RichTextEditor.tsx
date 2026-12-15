// Rich content editor for Blogs and Legal Articles (admin only).
// Built on contentEditable so the site needs no editor dependency. Output is
// HTML; the API sanitises it on save and the public pages sanitise it again.
import { useEffect, useRef, useState } from 'react'
import {
  Bold, Italic, Underline, Strikethrough, Heading2, Heading3, Heading4, Pilcrow, List, ListOrdered, Quote,
  AlignLeft, AlignCenter, AlignRight, Link2, Unlink, ImagePlus, Image as ImageIcon, Film, Youtube, Minus,
  RemoveFormatting, Undo2, Redo2, Code2, Loader2, Check, X,
} from 'lucide-react'
import { sanitizeHtml } from '../lib/cms'
import { detectVideo } from '../lib/videoEmbed'

interface Props {
  value: string
  onChange: (html: string) => void
  onUpload: (file: File) => Promise<string>
  /** Change this to load a different document into the editor. */
  docKey: string | number
  placeholder?: string
  invalid?: boolean
}

type Prompt = { kind: 'link' | 'embed' | 'image-url'; value: string; caption?: string } | null

function ToolBtn({ title, on, onClick, disabled, children }: { title: string; on?: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={on} className={`rte__btn${on ? ' rte__btn--on' : ''}`}
      onMouseDown={e => e.preventDefault()} onClick={onClick} disabled={disabled}>{children}</button>
  )
}

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export default function RichTextEditor({ value, onChange, onUpload, docKey, placeholder, invalid }: Props) {
  const areaRef = useRef<HTMLDivElement>(null)
  const rangeRef = useRef<Range | null>(null)
  const imgInput = useRef<HTMLInputElement>(null)
  const vidInput = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState(false)
  const [prompt, setPrompt] = useState<Prompt>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [, force] = useState(0)

  // Load the document when the edited item changes (not on every keystroke).
  useEffect(() => {
    if (areaRef.current) areaRef.current.innerHTML = value || ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docKey, source])

  // Remember the caret inside the editor so toolbar actions insert at the right place.
  useEffect(() => {
    const onSel = () => {
      const sel = window.getSelection()
      if (sel && sel.rangeCount && areaRef.current?.contains(sel.anchorNode)) {
        rangeRef.current = sel.getRangeAt(0).cloneRange()
        force(n => n + 1) // refresh active-state of toolbar buttons
      }
    }
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [])

  const emit = () => { if (areaRef.current) onChange(areaRef.current.innerHTML) }

  const restore = () => {
    const el = areaRef.current
    if (!el) return
    el.focus()
    const sel = window.getSelection()
    if (sel && rangeRef.current) { sel.removeAllRanges(); sel.addRange(rangeRef.current) }
    else if (sel) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); sel.removeAllRanges(); sel.addRange(r) }
  }

  const exec = (cmd: string, arg?: string) => { restore(); document.execCommand(cmd, false, arg); emit() }
  const insertHtml = (html: string) => { restore(); document.execCommand('insertHTML', false, html); emit() }
  const isOn = (cmd: string) => { try { return document.queryCommandState(cmd) } catch { return false } }
  const block = () => { try { return String(document.queryCommandValue('formatBlock')).toLowerCase() } catch { return '' } }

  const upload = async (file: File | undefined, kind: 'image' | 'video') => {
    if (!file) return
    setError(''); setBusy(kind === 'image' ? 'Uploading image...' : 'Uploading video...')
    try {
      const url = await onUpload(file)
      if (kind === 'image') insertHtml(`<figure class="cms-figure"><img src="${escapeAttr(url)}" alt="${escapeAttr(file.name.replace(/\.[^.]+$/, ''))}" /><figcaption>Caption</figcaption></figure><p><br></p>`)
      else insertHtml(`<figure class="cms-video"><video controls preload="metadata" src="${escapeAttr(url)}"></video></figure><p><br></p>`)
    } catch (e) { setError((e as Error).message || 'Upload failed') }
    setBusy(null)
  }

  const applyPrompt = () => {
    if (!prompt) return
    const v = prompt.value.trim()
    if (!/^https?:\/\/\S+$/i.test(v) && !(prompt.kind === 'link' && /^(mailto:|tel:|\/)/i.test(v))) { setError('Enter a full link starting with https://'); return }
    setError('')
    if (prompt.kind === 'link') {
      const sel = rangeRef.current
      if (sel && !sel.collapsed) exec('createLink', v)
      else insertHtml(`<a href="${escapeAttr(v)}">${escapeAttr(v)}</a>`)
      // open external links in a new tab
      areaRef.current?.querySelectorAll(`a[href="${CSS.escape(v)}"]`).forEach(a => { if (/^https?:/i.test(v)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer') } })
      emit()
    } else if (prompt.kind === 'image-url') {
      const cap = prompt.caption?.trim()
      insertHtml(`<figure class="cms-figure"><img src="${escapeAttr(v)}" alt="${escapeAttr(cap || '')}" />${cap ? `<figcaption>${escapeAttr(cap)}</figcaption>` : ''}</figure><p><br></p>`)
    } else {
      const info = detectVideo(v)
      if (!info.embedUrl || info.platform === 'generic') {
        if (/\.(mp4|webm|ogg|mov)(\?|$)/i.test(v)) insertHtml(`<figure class="cms-video"><video controls preload="metadata" src="${escapeAttr(v)}"></video></figure><p><br></p>`)
        else { setError('Paste a YouTube, Vimeo, Facebook, Instagram or TikTok video link'); return }
      } else insertHtml(`<div class="cms-embed"><iframe src="${escapeAttr(info.embedUrl)}" title="Embedded video" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div><p><br></p>`)
    }
    setPrompt(null)
  }

  const onPaste = (e: React.ClipboardEvent) => {
    const html = e.clipboardData.getData('text/html')
    if (!html) return
    e.preventDefault()
    // strip Word/Docs styling and anything unsafe from pasted content
    insertHtml(sanitizeHtml(html.replace(/<!--[\s\S]*?-->/g, '')))
  }

  const words = (value || '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length
  const b = block()

  return (
    <div className={`rte${invalid ? ' rte--invalid' : ''}`}>
      <div className="rte__toolbar" role="toolbar" aria-label="Formatting">
        <ToolBtn disabled={source} title="Paragraph" on={b === 'p' || b === 'div'} onClick={() => exec('formatBlock', '<p>')}><Pilcrow size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Heading 2" on={b === 'h2'} onClick={() => exec('formatBlock', '<h2>')}><Heading2 size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Heading 3" on={b === 'h3'} onClick={() => exec('formatBlock', '<h3>')}><Heading3 size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Heading 4" on={b === 'h4'} onClick={() => exec('formatBlock', '<h4>')}><Heading4 size={16} /></ToolBtn>
        <span className="rte__sep" />
        <ToolBtn disabled={source} title="Bold" on={isOn('bold')} onClick={() => exec('bold')}><Bold size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Italic" on={isOn('italic')} onClick={() => exec('italic')}><Italic size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Underline" on={isOn('underline')} onClick={() => exec('underline')}><Underline size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Strikethrough" on={isOn('strikeThrough')} onClick={() => exec('strikeThrough')}><Strikethrough size={16} /></ToolBtn>
        <span className="rte__sep" />
        <ToolBtn disabled={source} title="Bulleted list" on={isOn('insertUnorderedList')} onClick={() => exec('insertUnorderedList')}><List size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Numbered list" on={isOn('insertOrderedList')} onClick={() => exec('insertOrderedList')}><ListOrdered size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Quote" on={b === 'blockquote'} onClick={() => exec('formatBlock', '<blockquote>')}><Quote size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Divider" onClick={() => exec('insertHorizontalRule')}><Minus size={16} /></ToolBtn>
        <span className="rte__sep" />
        <ToolBtn disabled={source} title="Align left" onClick={() => exec('justifyLeft')}><AlignLeft size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Align center" onClick={() => exec('justifyCenter')}><AlignCenter size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Align right" onClick={() => exec('justifyRight')}><AlignRight size={16} /></ToolBtn>
        <span className="rte__sep" />
        <ToolBtn disabled={source} title="Insert link" onClick={() => setPrompt({ kind: 'link', value: 'https://' })}><Link2 size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Remove link" onClick={() => exec('unlink')}><Unlink size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Upload image" onClick={() => imgInput.current?.click()}><ImagePlus size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Image from link" onClick={() => setPrompt({ kind: 'image-url', value: 'https://', caption: '' })}><ImageIcon size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Upload video" onClick={() => vidInput.current?.click()}><Film size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Embed video (YouTube, Vimeo, Facebook...)" onClick={() => setPrompt({ kind: 'embed', value: 'https://' })}><Youtube size={16} /></ToolBtn>
        <span className="rte__sep" />
        <ToolBtn disabled={source} title="Clear formatting" onClick={() => { exec('removeFormat'); exec('formatBlock', '<p>') }}><RemoveFormatting size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Undo" onClick={() => exec('undo')}><Undo2 size={16} /></ToolBtn>
        <ToolBtn disabled={source} title="Redo" onClick={() => exec('redo')}><Redo2 size={16} /></ToolBtn>
        <ToolBtn title="HTML source" on={source} onClick={() => setSource(s => !s)}><Code2 size={16} /></ToolBtn>
      </div>

      {prompt && (
        <div className="rte__prompt">
          <label>{prompt.kind === 'link' ? 'Link URL' : prompt.kind === 'embed' ? 'Video link' : 'Image URL'}</label>
          <input autoFocus value={prompt.value} onChange={e => setPrompt({ ...prompt, value: e.target.value })}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); applyPrompt() } if (e.key === 'Escape') setPrompt(null) }} />
          {prompt.kind === 'image-url' && <input placeholder="Caption (optional)" value={prompt.caption} onChange={e => setPrompt({ ...prompt, caption: e.target.value })} />}
          <button type="button" className="rte__btn rte__btn--on" title="Insert" onClick={applyPrompt}><Check size={16} /></button>
          <button type="button" className="rte__btn" title="Cancel" onClick={() => { setPrompt(null); setError('') }}><X size={16} /></button>
        </div>
      )}
      {(busy || error) && <div className={`rte__status${error ? ' rte__status--err' : ''}`}>{busy && <Loader2 size={14} className="rbtn-spin" />} {error || busy}</div>}

      {source ? (
        <textarea className="rte__source" value={value} onChange={e => onChange(e.target.value)} spellCheck={false} aria-label="HTML source" />
      ) : (
        <div ref={areaRef} className="rte__area cms-content" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true"
          aria-label="Article content" data-placeholder={placeholder || 'Start writing...'} onInput={emit} onBlur={emit} onPaste={onPaste} />
      )}
      <div className="rte__footer">{words.toLocaleString()} words · about {Math.max(1, Math.round(words / 200))} min read</div>

      <input ref={imgInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onChange={e => { upload(e.target.files?.[0], 'image'); e.target.value = '' }} />
      <input ref={vidInput} type="file" accept="video/mp4,video/webm,video/quicktime" hidden onChange={e => { upload(e.target.files?.[0], 'video'); e.target.value = '' }} />
    </div>
  )
}
