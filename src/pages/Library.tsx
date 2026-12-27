// Explore › Knowledge › E-Library: books and documents uploaded in /admin (E-Library).
// The list shows only small cover images; a PDF loads when someone reads or downloads it.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, Download, ExternalLink, Eye, FileText, Library as LibraryIcon, Search, Star, X } from 'lucide-react'
import { apiUrl } from '../lib/api'
import { useLiveVersion } from '../lib/live'
import { SITE_ORIGIN, isOwnPdf, noteExcerpt, noteHtml, pdfUrl, useSeo } from '../lib/cms'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import '../styles/caselaw.css' // shared search bar, tags, actions and PDF viewer
import '../styles/library.css'

export interface Book {
  id: number
  slug: string | null
  title: string
  author: string | null
  category: string | null
  description: string | null
  publisher: string | null
  year: number | null
  language: string | null
  pages: number | null
  file_size: number | null
  cover_url: string | null
  file_url: string
  featured: boolean
  views: number | null
  downloads: number | null
  created_at: string
}

const PAGE = 24
const bookKey = (b: Book) => b.slug || String(b.id)
// Some Acts link to the official government website, which has the current text, and have no PDF here.
const hasPdf = (b: Book) => isOwnPdf(b.file_url)
// An official text we host (public/library), as opposed to our own summaries and guides.
const isOfficialCopy = (b: Book) => b.file_url.startsWith(`${SITE_ORIGIN}/library/`) && !b.file_url.endsWith('-summary.pdf')
const sourceName = (b: Book) => { try { return new URL(b.file_url).hostname.replace(/^www\./, '') } catch { return 'the official website' } }
const downloadUrl = (b: Book) => apiUrl(`/api/library-download?id=${b.id}`)
const fmtSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const fmtCount = (n: number | null) => { const v = n || 0; return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(v) }

// Phones and tablets don't show PDFs inside a page reliably: open them instead.
const canEmbedPdf = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px) and (pointer: fine)').matches

type Sort = 'new' | 'popular' | 'title'

function Cover({ book, eager }: { book: Book; eager?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (book.cover_url && !failed) {
    return <img className="lib-cover__img" src={book.cover_url} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" width={300} height={400} onError={() => setFailed(true)} />
  }
  // No cover uploaded: a plain book jacket in the site colours.
  return (
    <div className="lib-cover__plain" aria-hidden="true">
      <LibraryIcon size={30} strokeWidth={1.4} />
      <span>{book.title}</span>
      {book.author && <small>{book.author}</small>}
    </div>
  )
}

export default function Library({ onBack, initialSlug }: { onBack: () => void; initialSlug?: string | null }) {
  const [items, setItems] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState<Sort>('new')
  const [shown, setShown] = useState(PAGE)
  const [openKey, setOpenKey] = useState<string | null>(initialSlug ?? null)
  // On a computer the PDF is shown on the book's page straight away.
  const [reading, setReading] = useState(canEmbedPdf)
  const live = useLiveVersion('library')

  useEffect(() => {
    fetch(apiUrl('/api/library'))
      .then(async r => { if (!r.ok) throw new Error('The library could not be loaded.'); return r.json() })
      .then(d => { setItems(Array.isArray(d) ? d : []); setError('') })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [reloadKey, live])

  // Keep the address bar in step so a book can be shared or bookmarked.
  const open = (b: Book | null) => {
    const key = b ? bookKey(b) : null
    setOpenKey(key); setReading(canEmbedPdf())
    window.history.pushState({}, '', key ? `/e-library/${key}` : '/e-library')
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const onPop = () => {
      const m = window.location.pathname.match(/^\/e-library\/([a-z0-9-]+)\/?$/)
      setOpenKey(m ? m[1] : null); setReading(canEmbedPdf())
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const categories = useMemo(() => ['All', ...Array.from(new Set(items.map(i => i.category).filter(Boolean) as string[])).sort()], [items])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = items.filter(i =>
      (category === 'All' || i.category === category) &&
      (!q || [i.title, i.author, i.publisher, i.description, i.category, String(i.year ?? '')].some(v => v && v.toLowerCase().includes(q))))
    if (sort === 'popular') return [...list].sort((a, b) => ((b.views || 0) + (b.downloads || 0) * 3) - ((a.views || 0) + (a.downloads || 0) * 3))
    if (sort === 'title') return [...list].sort((a, b) => a.title.localeCompare(b.title))
    return list // the API already returns featured first, then newest
  }, [items, query, category, sort])

  const current = openKey ? items.find(i => bookKey(i) === openKey) : null

  // One view per book per visit.
  useEffect(() => {
    if (!current) return
    const k = `lib-viewed-${current.id}`
    try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1') } catch { /* private mode */ }
    const id = current.id
    fetch(apiUrl('/api/library-views'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d && typeof d.views === 'number') setItems(list => list.map(i => (i.id === id ? { ...i, views: d.views } : i))) })
      .catch(() => {})
  }, [current])

  useSeo(current
    ? { title: current.title, description: noteExcerpt(current.description, 300), url: `/e-library/${bookKey(current)}`, image: current.cover_url }
    : { title: 'E-Library: Acts, Rules & Free Legal Guides', description: "Plain-language guides to Pakistan's main Acts and rules, with key sections, official text and free PDF guides.", url: '/e-library', type: 'website' })

  const startReading = (b: Book) => {
    if (canEmbedPdf()) { setReading(true); setTimeout(() => document.getElementById('lib-reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) }
    else window.open(pdfUrl(b.file_url), '_blank', 'noopener')
  }

  return (
    <div className="cert-page">
      <BackButton onClick={current ? () => open(null) : onBack}>{current ? 'All books' : 'Back to Home'}</BackButton>
      <div className="cert-header">
        <div className="ra-container">
          <div className="cert-header__content">
            <div className="ra-section__label">Knowledge</div>
            <h1 className="cert-header__title">E-Library</h1>
            <div className="ra-divider ra-divider--center" />
            <p className="cert-header__sub">Pakistan's main Acts and rules explained in plain words, with links to the official text, and free PDF guides to download.</p>
          </div>
        </div>
      </div>

      <div className="cert-body">
        <div className="ra-container">
          {openKey && !loading && !error && !current && (
            <div className="ne-empty">
              <p>That book isn't available any more.</p>
              <Button variant="outline" icon={<ArrowLeft />} onClick={() => open(null)}>Browse the library</Button>
            </div>
          )}

          {current ? (
            <article className="lib-detail">
              <div className="lib-detail__grid">
                <div className="lib-detail__cover lib-cover"><Cover book={current} eager /></div>
                <div className="lib-detail__info">
                  <div className="lib-detail__tags">
                    {current.category && <span className="cl-tag">{current.category}</span>}
                    {current.featured && <span className="lib-featured"><Star size={12} aria-hidden="true" /> Featured</span>}
                  </div>
                  <h2 className="lib-detail__title">{current.title}</h2>
                  {current.author && <div className="lib-detail__author">by {current.author}</div>}
                  <dl className="lib-meta">
                    {current.publisher && <div><dt>Publisher</dt><dd>{current.publisher}</dd></div>}
                    {!!current.year && <div><dt>Year</dt><dd>{current.year}</dd></div>}
                    {current.language && <div><dt>Language</dt><dd>{current.language}</dd></div>}
                    {!!current.pages && <div><dt>Pages</dt><dd>{current.pages}</dd></div>}
                    {current.file_size ? <div><dt>File</dt><dd>PDF, {fmtSize(current.file_size)}</dd></div> : null}
                    <div><dt>Readers</dt><dd>{fmtCount(current.views)} views{hasPdf(current) && <> · {fmtCount(current.downloads)} downloads</>}</dd></div>
                  </dl>
                  {current.description && <div className="lib-detail__desc cms-content" dangerouslySetInnerHTML={{ __html: noteHtml(current.description) }} />}
                  <div className="cl-actions">
                    {!hasPdf(current) ? (
                      <Button variant="primary" icon={<ExternalLink />} href={current.file_url} target="_blank" rel="noopener noreferrer">Read the full text on {sourceName(current)}</Button>
                    ) : (<>
                    <Button variant="primary" icon={<BookOpen />} onClick={() => startReading(current)}>Read online</Button>
                    <Button variant="secondary" icon={<Download />} href={downloadUrl(current)}>Download PDF</Button>
                    <Button variant="outline" icon={<ExternalLink />} href={pdfUrl(current.file_url)} target="_blank" rel="noopener noreferrer">Open in new tab</Button>
                    </>)}
                  </div>
                </div>
              </div>
              {isOfficialCopy(current) && (
                <p className="cl-viewer-note"><FileText size={16} aria-hidden="true" /> Official text{current.publisher ? ` from ${current.publisher}` : ''}, downloaded in December 2026. Later amendments are not in this copy.</p>
              )}
              {reading && hasPdf(current) && (
                <div id="lib-reader" className="lib-reader">
                  <div className="lib-reader__bar">
                    <span><FileText size={16} aria-hidden="true" /> {current.title}</span>
                    <button type="button" onClick={() => setReading(false)} aria-label="Close reader"><X size={18} /></button>
                  </div>
                  <iframe className="cl-viewer" src={`${pdfUrl(current.file_url)}#view=FitH`} title={`Read: ${current.title}`} loading="lazy" />
                </div>
              )}
            </article>
          ) : !openKey && (
            <>
              <div className="cl-toolbar">
                <label className="cl-search">
                  <Search size={18} aria-hidden="true" />
                  <input type="search" placeholder="Search by title, author or subject" value={query} onChange={e => { setQuery(e.target.value); setShown(PAGE) }} aria-label="Search the library" />
                  {query && <button type="button" onClick={() => { setQuery(''); setShown(PAGE) }} aria-label="Clear search"><X size={16} /></button>}
                </label>
                <select className="cl-court lib-sort" value={sort} onChange={e => { setSort(e.target.value as Sort); setShown(PAGE) }} aria-label="Sort books">
                  <option value="new">Newest first</option>
                  <option value="popular">Most read</option>
                  <option value="title">Title A to Z</option>
                </select>
              </div>
              {categories.length > 2 && (
                <div className="ne-filters" role="group" aria-label="Filter by category">
                  {categories.map(c => <button key={c} className={`ne-filter-btn ${category === c ? 'active' : ''}`} onClick={() => { setCategory(c); setShown(PAGE) }}>{c}</button>)}
                </div>
              )}

              {error ? (
                <div className="ne-empty"><p>{error}</p><Button variant="outline" onClick={() => { setLoading(true); setReloadKey(k => k + 1) }}>Try again</Button></div>
              ) : loading ? (
                <div className="lib-grid">{[1, 2, 3, 4, 5, 6, 7, 8].map(i => <div key={i} className="ne-skeleton lib-skeleton" />)}</div>
              ) : filtered.length === 0 ? (
                <div className="ne-empty">
                  <div className="ne-empty__icon"><LibraryIcon size={44} strokeWidth={1.4} aria-hidden="true" /></div>
                  <p>{items.length ? 'No books match your search.' : 'Books will appear here soon.'}</p>
                </div>
              ) : (
                <>
                  <p className="cl-count">{filtered.length} {filtered.length === 1 ? 'book' : 'books'}</p>
                  <div className="lib-grid">
                    {filtered.slice(0, shown).map((b, i) => (
                      <article key={b.id} className="lib-card">
                        <a href={`/e-library/${bookKey(b)}`} className="lib-card__cover lib-cover" onClick={e => { e.preventDefault(); open(b) }} aria-label={`Open ${b.title}`}>
                          <Cover book={b} eager={i < 4} />
                          {b.featured && <span className="lib-featured lib-featured--float"><Star size={12} aria-hidden="true" /> Featured</span>}
                          <span className="lib-card__hover"><BookOpen size={18} aria-hidden="true" /> View book</span>
                        </a>
                        <div className="lib-card__body">
                          {b.category && <span className="lib-card__cat">{b.category}</span>}
                          <h3 className="lib-card__title"><a href={`/e-library/${bookKey(b)}`} onClick={e => { e.preventDefault(); open(b) }}>{b.title}</a></h3>
                          {b.author && <div className="lib-card__author">{b.author}</div>}
                          <div className="lib-card__meta">
                            {[b.pages ? `${b.pages} pages` : '', b.year ? String(b.year) : '', b.language || ''].filter(Boolean).join(' · ')}
                          </div>
                          <div className="lib-card__foot">
                            <span className="lib-card__stats" title={`${b.views || 0} views, ${b.downloads || 0} downloads`}>
                              <Eye size={14} aria-hidden="true" /> {fmtCount(b.views)}
                              {hasPdf(b) && <><Download size={14} aria-hidden="true" /> {fmtCount(b.downloads)}</>}
                            </span>
                            {hasPdf(b) && <a className="lib-card__dl" href={downloadUrl(b)} aria-label={`Download PDF: ${b.title}`}><Download size={16} aria-hidden="true" /> PDF</a>}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                  {filtered.length > shown && (
                    <div className="lib-more"><Button variant="outline" onClick={() => setShown(n => n + PAGE)}>Show more books ({filtered.length - shown} more)</Button></div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
