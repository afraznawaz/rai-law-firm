// Explore › Knowledge › Case Law: judgments uploaded in /admin (Case Law),
// with search and filters, a reading view and a PDF download.
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Download, ExternalLink, FileText, Gavel, Search, X } from 'lucide-react'
import { apiUrl } from '../lib/api'
import { useLiveVersion } from '../lib/live'
import { caseCoverUrl, isOwnPdf, noteExcerpt, noteHtml, pdfUrl, useSeo } from '../lib/cms'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import '../styles/caselaw.css'

export interface CaseLaw {
  id: number
  slug: string | null
  title: string
  citation: string | null
  court: string | null
  year: number | null
  category: string | null
  parties: string | null
  judges: string | null
  decision_date: string | null
  summary: string | null
  file_url: string | null
  cover_url?: string | null
  created_at: string
}

const fileName = (c: CaseLaw) => `${(c.citation || c.title).replace(/[^\w\s.-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 80) || 'judgment'}.pdf`
// The backend answers with a short-lived link that saves the PDF under this name
// (Supabase Storage sends it as a download with ?download=<name>).
const downloadUrl = (c: CaseLaw) => apiUrl(`/api/file-download?url=${encodeURIComponent(c.file_url || '')}&name=${encodeURIComponent(fileName(c))}`)
// Our own case notes are PDFs too, but they are not the judgment.
const isCaseNote = (c: CaseLaw) => !c.file_url || c.file_url.endsWith('-case-note.pdf')
const coverOf = (c: CaseLaw) => c.cover_url || caseCoverUrl(c.slug)
const caseKey = (c: CaseLaw) => c.slug || String(c.id)

// Phones and tablets don't show PDFs inside a page reliably: open them instead.
const canEmbedPdf = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px) and (pointer: fine)').matches

// The picture uploaded in /admin, or the illustrated cover made for the case. Any other case (for example one added in /admin)
// gets a cover in the same style with its own name.
function CaseCover({ item, onMissing }: { item: CaseLaw; onMissing?: () => void }) {
  const [failed, setFailed] = useState<string | null>(null)
  const src = coverOf(item)
  if (src && failed !== src) return <img src={src} alt="" loading="lazy" decoding="async" onError={() => { setFailed(src); onMissing?.() }} />
  return (
    <span className="cl-cover__auto" aria-hidden="true">
      <span className="cl-cover__panel">
        <strong>{item.title}</strong>
        {item.citation && <span>{item.citation}</span>}
        <small>Rai &amp; Associates</small>
      </span>
    </span>
  )
}

export default function CaseLaws({ onBack, initialSlug }: { onBack: () => void; initialSlug?: string | null }) {
  const [items, setItems] = useState<CaseLaw[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [court, setCourt] = useState('All courts')
  const [openKey, setOpenKey] = useState<string | null>(initialSlug ?? null)
  const [noCover, setNoCover] = useState<number | null>(null) // the open case, when it has no picture to share
  const live = useLiveVersion('caselaws')

  useEffect(() => {
    fetch(apiUrl('/api/caselaws'))
      .then(async r => { if (!r.ok) throw new Error('Case law could not be loaded.'); return r.json() })
      .then(d => { setItems(Array.isArray(d) ? d : []); setError('') })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [reloadKey, live])

  // Keep the address bar in step so a judgment can be shared or bookmarked.
  const open = (c: CaseLaw | null) => {
    const key = c ? caseKey(c) : null
    setOpenKey(key)
    window.history.pushState({}, '', key ? `/case-law/${key}` : '/case-law')
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const onPop = () => {
      const m = window.location.pathname.match(/^\/case-law\/([a-z0-9-]+)\/?$/)
      setOpenKey(m ? m[1] : null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const categories = useMemo(() => ['All', ...Array.from(new Set(items.map(i => i.category).filter(Boolean) as string[])).sort()], [items])
  const courts = useMemo(() => ['All courts', ...Array.from(new Set(items.map(i => i.court).filter(Boolean) as string[])).sort()], [items])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter(i =>
      (category === 'All' || i.category === category) &&
      (court === 'All courts' || i.court === court) &&
      (!q || [i.title, i.citation, i.parties, i.summary, i.court, i.judges, String(i.year ?? '')].some(v => v && v.toLowerCase().includes(q))))
  }, [items, query, category, court])

  const current = openKey ? items.find(i => caseKey(i) === openKey) : null

  useSeo(current
    ? { title: `${current.title}${current.citation ? ` (${current.citation})` : ''}`, description: noteExcerpt(current.summary, 300), url: `/case-law/${caseKey(current)}`, image: noCover === current.id ? null : coverOf(current), author: 'Rai & Associates' }
    : { title: 'Case Law & Judgments', description: "Summaries of leading judgments from Pakistan's courts and tribunals: the facts, the legal question and the decision.", url: '/case-law', type: 'website' })

  return (
    <div className="cert-page">
      <BackButton onClick={current ? () => open(null) : onBack}>{current ? 'All case law' : 'Back to Home'}</BackButton>
      <div className="cert-header">
        <div className="ra-container">
          <div className="cert-header__content">
            <div className="ra-section__label">Knowledge</div>
            <h1 className="cert-header__title">Case Law</h1>
            <div className="ra-divider ra-divider--center" />
            <p className="cert-header__sub">Leading judgments from Pakistan's courts and tribunals: the facts, the legal question and the decision, with the full judgment where available.</p>
          </div>
        </div>
      </div>

      <div className="cert-body">
        <div className="ra-container">
          {openKey && !loading && !error && !current && (
            <div className="ne-empty">
              <p>That judgment isn't available any more.</p>
              <Button variant="outline" icon={<ArrowLeft />} onClick={() => open(null)}>Browse all case law</Button>
            </div>
          )}

          {current ? (
            <article className="cl-detail">
              <div className="cl-detail__head">
                <div className="cl-cover cl-detail__cover"><CaseCover key={current.id} item={current} onMissing={() => setNoCover(current.id)} /></div>
                {current.category && <span className="cl-tag">{current.category}</span>}
                <h2 className="cl-detail__title">{current.title}</h2>
                {current.citation && <div className="cl-detail__citation">{current.citation}</div>}
              </div>
              <dl className="cl-meta">
                {current.court && <div><dt>Court</dt><dd>{current.court}</dd></div>}
                {(current.decision_date || current.year) && <div><dt>Decided</dt><dd>{current.decision_date || current.year}</dd></div>}
                {current.parties && <div><dt>Parties</dt><dd>{current.parties}</dd></div>}
                {current.judges && <div><dt>Judges</dt><dd>{current.judges}</dd></div>}
              </dl>
              {current.summary && <div className="cl-detail__summary cms-content" dangerouslySetInnerHTML={{ __html: noteHtml(current.summary) }} />}
              {isCaseNote(current) && (
                <p className="cl-viewer-note"><FileText size={16} aria-hidden="true" /> This is our own summary for general information. Read the reported judgment before you rely on it.</p>
              )}
              {current.file_url && (<>
              <div className="cl-actions">
                <Button variant="primary" icon={<Download />} href={downloadUrl(current)}>Download PDF</Button>
                <Button variant="outline" icon={<ExternalLink />} href={pdfUrl(current.file_url)} target="_blank" rel="noopener noreferrer">Open in new tab</Button>
              </div>
              {canEmbedPdf() && isOwnPdf(current.file_url) ? (
                <iframe className="cl-viewer" src={`${pdfUrl(current.file_url)}#view=FitH`} title={`${isCaseNote(current) ? 'Case note' : 'Judgment'}: ${current.title}`} loading="lazy" />
              ) : (
                <p className="cl-viewer-note"><FileText size={16} aria-hidden="true" /> Tap "Open in new tab" to read the PDF, or download it to keep a copy.</p>
              )}
              </>)}
            </article>
          ) : !openKey && (
            <>
              <div className="cl-toolbar">
                <label className="cl-search">
                  <Search size={18} aria-hidden="true" />
                  <input type="search" placeholder="Search by title, citation, party or court" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search case law" />
                  {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={16} /></button>}
                </label>
                {courts.length > 2 && (
                  <select className="cl-court" value={court} onChange={e => setCourt(e.target.value)} aria-label="Filter by court">
                    {courts.map(c => <option key={c}>{c}</option>)}
                  </select>
                )}
              </div>
              {categories.length > 2 && (
                <div className="ne-filters" role="group" aria-label="Filter by category">
                  {categories.map(c => <button key={c} className={`ne-filter-btn ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}</button>)}
                </div>
              )}

              {error ? (
                <div className="ne-empty"><p>{error}</p><Button variant="outline" onClick={() => { setLoading(true); setReloadKey(k => k + 1) }}>Try again</Button></div>
              ) : loading ? (
                <div className="cl-grid">{[1, 2, 3, 4].map(i => <div key={i} className="ne-skeleton cl-skeleton" />)}</div>
              ) : filtered.length === 0 ? (
                <div className="ne-empty">
                  <div className="ne-empty__icon"><Gavel size={44} strokeWidth={1.4} aria-hidden="true" /></div>
                  <p>{items.length ? 'No judgments match your search.' : 'Case law will appear here soon.'}</p>
                </div>
              ) : (
                <>
                  <p className="cl-count">{filtered.length} {filtered.length === 1 ? 'judgment' : 'judgments'}</p>
                  <div className="cl-grid">
                    {filtered.map(c => (
                      <div key={c.id} className="cl-card">
                        <a className="cl-cover cl-card__cover" href={`/case-law/${caseKey(c)}`} onClick={e => { e.preventDefault(); open(c) }} tabIndex={-1} aria-hidden="true"><CaseCover item={c} /></a>
                        <div className="cl-card__top">
                          {c.category && <span className="cl-tag">{c.category}</span>}
                          {c.year && <span className="cl-card__year">{c.year}</span>}
                        </div>
                        <h3 className="cl-card__title"><a href={`/case-law/${caseKey(c)}`} onClick={e => { e.preventDefault(); open(c) }}>{c.title}</a></h3>
                        {c.citation && <div className="cl-card__citation">{c.citation}</div>}
                        {c.court && <div className="cl-card__court"><Gavel size={14} aria-hidden="true" /> {c.court}</div>}
                        {c.summary && <p className="cl-card__summary">{noteExcerpt(c.summary)}</p>}
                        <div className="cl-card__actions">
                          <Button variant="secondary" icon={<FileText />} onClick={() => open(c)}>Read</Button>
                          {c.file_url && <Button variant="outline" icon={<Download />} href={downloadUrl(c)} aria-label={`Download PDF: ${c.title}`}>PDF</Button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
