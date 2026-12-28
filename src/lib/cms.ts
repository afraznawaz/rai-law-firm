// Shared helpers for content managed in the admin CMS (Blogs, Legal Articles,
// Memberships & Case Records, Certificate Gallery, News & Events).
import { useEffect } from 'react'
import DOMPurify from 'dompurify'
import { apiUrl } from './api'

export type SocialPlatform = 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'linkedin' | 'x' | 'whatsapp' | 'website'
export interface SocialLink { platform: SocialPlatform; url: string; label?: string }

export interface ArticleRecord {
  id: number
  title: string
  slug: string
  category: string
  excerpt: string
  content: string
  content_format?: 'html' | 'text'
  author: string
  author_title?: string | null
  author_bio?: string | null
  author_image?: string | null
  cover_image?: string | null
  image_url?: string | null
  video_url?: string | null
  tags?: string[]
  published: boolean
  published_at?: string | null
  seo_title?: string | null
  seo_description?: string | null
  seo_keywords?: string | null
  og_image?: string | null
  social_links?: SocialLink[]
  views?: number
  created_at: string
  updated_at?: string
}

export const SOCIAL_PLATFORMS: { value: SocialPlatform; label: string; color: string }[] = [
  { value: 'facebook', label: 'Facebook', color: '#1877f2' },
  { value: 'instagram', label: 'Instagram', color: '#e1306c' },
  { value: 'youtube', label: 'YouTube', color: '#ff0000' },
  { value: 'tiktok', label: 'TikTok', color: '#010101' },
  { value: 'linkedin', label: 'LinkedIn', color: '#0a66c2' },
  { value: 'x', label: 'X (Twitter)', color: '#111111' },
  { value: 'whatsapp', label: 'WhatsApp', color: '#25d366' },
  { value: 'website', label: 'Website', color: '#0d3d1e' },
]

/** Date shown on an article: its publication date, else when it was created. */
export const articleDate = (a: Pick<ArticleRecord, 'published_at' | 'created_at'>) => a.published_at || a.created_at

export function formatDate(value: string | null | undefined, month: 'short' | 'long' = 'short') {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-PK', { day: 'numeric', month, year: 'numeric' })
}

/** Turns an ISO timestamp into the value a datetime-local input expects (local time). */
export function toLocalInput(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function slugify(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120)
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Older posts were plain text with **bold** and blank-line paragraphs. */
export function legacyTextToHtml(text: string) {
  if (!text) return ''
  return text.split(/\n{2,}/).map(para => {
    const html = escapeHtml(para).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>')
    return `<p>${html}</p>`
  }).join('')
}

// ── HTML allow-list (defence in depth; the API already sanitises on save) ────
const EMBED_HOSTS = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com', 'www.facebook.com', 'www.instagram.com', 'www.tiktok.com']
const ALLOWED: Record<string, string[]> = {
  p: [], br: [], hr: [], h2: [], h3: [], h4: [], strong: [], b: [], em: [], i: [], u: [], s: [], sub: [], sup: [], mark: [],
  a: ['href', 'target', 'rel', 'title'], ul: [], ol: [], li: [], blockquote: [], pre: [], code: [], span: [], div: ['class'],
  figure: ['class'], figcaption: [], img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
  iframe: ['src', 'title', 'allow', 'allowfullscreen', 'frameborder', 'loading'],
  video: ['src', 'controls', 'poster', 'preload', 'width', 'height'], source: ['src', 'type'],
  table: [], thead: [], tbody: [], tr: [], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'],
}
const SAFE_URL = /^(https?:|mailto:|tel:|\/(?!\/)|#)/i

function safeUrl(tag: string, attr: string, value: string) {
  const v = value.trim()
  if (!SAFE_URL.test(v)) return null
  if (tag === 'iframe') {
    try { return EMBED_HOSTS.includes(new URL(v).hostname) ? v : null } catch { return null }
  }
  if (attr === 'src' && /^(mailto|tel):/i.test(v)) return null
  return v
}

export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const out = document.createElement('div')
  const copy = (src: Node, dest: Node) => {
    src.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) { dest.appendChild(document.createTextNode(node.textContent || '')); return }
      if (node.nodeType !== Node.ELEMENT_NODE) return
      const el = node as Element
      const tag = el.tagName.toLowerCase()
      if (!(tag in ALLOWED)) {
        if (['script', 'style', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'link', 'meta', 'base'].includes(tag)) return
        copy(el, dest) // unwrap unknown tags but keep their text
        return
      }
      const clean = document.createElement(tag)
      for (const attr of ALLOWED[tag]) {
        const v = el.getAttribute(attr)
        if (v === null) continue
        if (attr === 'href' || attr === 'src') {
          const u = safeUrl(tag, attr, v)
          if (u) clean.setAttribute(attr, u)
        } else clean.setAttribute(attr, v)
      }
      const align = (el as HTMLElement).style?.textAlign
      if (align && /^(left|right|center|justify)$/.test(align)) clean.setAttribute('style', `text-align:${align}`)
      if (tag === 'a' && clean.getAttribute('target') === '_blank') clean.setAttribute('rel', 'noopener noreferrer')
      if ((tag === 'img' || tag === 'iframe') && !clean.getAttribute('src')) return
      if (tag === 'img' || tag === 'iframe') clean.setAttribute('loading', 'lazy')
      copy(el, clean)
      dest.appendChild(clean)
    })
  }
  copy(doc.body, out)
  // Second, independent pass with DOMPurify (iframes already limited to video hosts above).
  return DOMPurify.sanitize(out.innerHTML, { ADD_TAGS: ['iframe'], ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'target', 'loading'] })
}

/**
 * HTML for a library description or case summary. These are plain text fields in
 * the admin; "## heading", "- item", **bold** and [text](link) are formatted.
 */
export function noteHtml(text: string | null | undefined): string {
  const inline = (s: string) => escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, '<a href="$2">$1</a>')
  const out: string[] = []
  let para: string[] = [], items: string[] = []
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`)
    if (items.length) out.push(`<ul>${items.map(i => `<li>${inline(i)}</li>`).join('')}</ul>`)
    para = []; items = []
  }
  for (const raw of (text || '').split('\n')) {
    const line = raw.trim()
    if (!line) flush()
    else if (line.startsWith('## ')) { flush(); out.push(`<h3>${inline(line.slice(3))}</h3>`) }
    else if (line.startsWith('- ')) { if (para.length) flush(); items.push(line.slice(2)) }
    else { if (items.length) flush(); para.push(line) }
  }
  flush()
  return sanitizeHtml(out.join(''))
}

/** The first paragraph of such a text without formatting, for cards and meta descriptions. */
export function noteExcerpt(text: string | null | undefined, max = 160): string {
  const first = (text || '').split(/\n{2,}/).find(p => p.trim() && !p.trim().startsWith('## ')) || ''
  const plain = first.replace(/^- /gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim()
  return plain.length > max ? `${plain.slice(0, max).replace(/\s+\S*$/, '')}…` : plain
}

/** HTML for an article body, whatever format it was saved in. */
export function articleHtml(a: Pick<ArticleRecord, 'content' | 'content_format'>) {
  return a.content_format === 'html' ? sanitizeHtml(a.content || '') : legacyTextToHtml(a.content || '')
}

// ── SEO: title, description, Open Graph and JSON-LD for an article page ─────
export const SITE_ORIGIN = 'https://raiandassociates.com.pk'

/** PDFs that are part of this website open from the address the visitor is on, so they can be shown in the page. */
export const pdfUrl = (url: string) => (url.startsWith(`${SITE_ORIGIN}/`) ? url.slice(SITE_ORIGIN.length) : url)
/** Whether a stored link is a PDF of ours (uploaded in the admin or part of the website). */
export const isOwnPdf = (url: string | null | undefined) => !!url && (url.includes('/storage/v1/object/public/') || url.startsWith(`${SITE_ORIGIN}/`))

/** The illustrated cover made for a case (public/images/covers/cases). Cases without one get a cover drawn on the page. */
export const caseCoverUrl = (slug: string | null | undefined) => (slug ? `/images/covers/cases/${slug}.jpg` : null)

interface SeoInput { title: string; description?: string | null; keywords?: string | null; image?: string | null; url?: string; type?: 'article' | 'website'; publishedAt?: string | null; author?: string | null; noindex?: boolean }

function setMeta(attr: 'name' | 'property', key: string, value: string | null | undefined, restore: (() => void)[]) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  const created = !el
  const previous = el?.getAttribute('content') ?? null
  if (!value) return
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', value)
  restore.push(() => { if (created) el!.remove(); else if (previous !== null) el!.setAttribute('content', previous) })
}

export function useSeo(seo: SeoInput | null) {
  const key = seo ? JSON.stringify(seo) : ''
  useEffect(() => {
    if (!seo) return
    const restore: (() => void)[] = []
    const prevTitle = document.title
    document.title = `${seo.title} | Rai & Associates`
    const abs = (u?: string | null) => (u ? new URL(u, window.location.origin).href : null)
    setMeta('name', 'description', seo.description, restore)
    setMeta('name', 'keywords', seo.keywords, restore)
    setMeta('property', 'og:title', seo.title, restore)
    setMeta('property', 'og:description', seo.description, restore)
    setMeta('property', 'og:image', abs(seo.image), restore)
    setMeta('property', 'og:type', seo.type || 'article', restore)
    setMeta('property', 'og:url', seo.url || window.location.href, restore)
    setMeta('name', 'twitter:card', seo.image ? 'summary_large_image' : 'summary', restore)
    setMeta('name', 'twitter:title', seo.title, restore)
    setMeta('name', 'twitter:description', seo.description, restore)
    setMeta('name', 'robots', seo.noindex ? 'noindex' : null, restore)
    // The address search engines should list for this page.
    const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const prevCanonical = canonical?.getAttribute('href')
    canonical?.setAttribute('href', `${SITE_ORIGIN}${new URL(seo.url || window.location.href, window.location.origin).pathname}`)
    const ld = document.createElement('script')
    ld.type = 'application/ld+json'
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': seo.type === 'website' ? 'WebPage' : 'Article', headline: seo.title, description: seo.description || undefined,
      image: abs(seo.image) || undefined, datePublished: seo.publishedAt || undefined,
      author: seo.author ? { '@type': /&|associates/i.test(seo.author) ? 'Organization' : 'Person', name: seo.author } : undefined,
      mainEntityOfPage: seo.url || window.location.href,
    })
    document.head.appendChild(ld)
    return () => { document.title = prevTitle; restore.forEach(fn => fn()); if (prevCanonical) canonical?.setAttribute('href', prevCanonical); ld.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
}

export function articleSeo(a: ArticleRecord | null, path: string): SeoInput | null {
  if (!a) return null
  return {
    title: a.seo_title || a.title,
    description: a.seo_description || a.excerpt,
    keywords: a.seo_keywords || (a.tags || []).join(', '),
    image: a.og_image || a.cover_image || a.image_url,
    url: new URL(path, window.location.origin).href,
    publishedAt: articleDate(a),
    author: a.author,
  }
}

/** GET a public CMS list; throws with the API's message on failure. */
export async function fetchPublic<T>(path: string): Promise<T[]> {
  const r = await fetch(apiUrl(path))
  const d = await r.json().catch(() => null)
  if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`)
  return Array.isArray(d) ? d : []
}
