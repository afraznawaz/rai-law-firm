import { useEffect, useState } from 'react'
import { fetchPublic } from '../lib/cms'
import { useLiveVersion } from '../lib/live'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import { ArrowRight, Calendar, FileText, Landmark, Search, X } from 'lucide-react'

// Certificate Gallery. Content is managed in the admin CMS (Certificate Gallery).
interface Cert { id: number; title: string; issued_by?: string; recipient?: string; description?: string; issued_date?: string; category?: string; image_url?: string; file_url?: string }

const TYPE_COLORS: Record<string, string> = {
  'Membership': '#c9a84c',
  'Academic': '#3b82f6',
  'Internship': '#10b981',
  'Recognition': '#8b5cf6',
  'Training': '#f59e0b',
  'Legal Training': '#ef4444',
}

export default function Certificates({ onBack }: { onBack: () => void }) {
  const [CERTS, setCerts] = useState<Cert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [filter, setFilter] = useState('All')
  const [reloadKey, setReloadKey] = useState(0)
  const live = useLiveVersion('certificates')
  const load = () => { setLoading(true); setError(''); setReloadKey(k => k + 1) }
  useEffect(() => {
    fetchPublic<Cert>('/api/certificates').then(setCerts).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [reloadKey, live])

  const types = ['All', ...Array.from(new Set(CERTS.map(c => c.category || 'Other')))]
  const filtered = filter === 'All' ? CERTS : CERTS.filter(c => (c.category || 'Other') === filter)
  const isPdf = (c: Cert) => !c.image_url && /\.pdf($|\?)/i.test(c.file_url || '')
  const src = (c: Cert) => c.image_url || c.file_url || ''

  return (
    <div className="cert-page">
      <BackButton onClick={onBack} />
      {/* Header */}
      <div className="cert-header">
        <div className="ra-container">
          <div className="cert-header__content">
            <div className="ra-section__label">Credentials & Achievements</div>
            <h1 className="cert-header__title">Certificates & Memberships</h1>
            <div className="ra-divider ra-divider--center" />
            <p className="cert-header__sub">Official certifications, memberships and academic achievements of Rai Afraz (Advocate)</p>
          </div>
          {/* Filters */}
          <div className="cert-filters">
            {types.map(t => (
              <button key={t} className={`ra-blog__filter ${filter === t ? 'active' : ''}`} onClick={() => setFilter(t)}>{t}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="cert-body">
        <div className="ra-container">
          {loading ? (
            <div className="cert-grid">{[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="ne-skeleton" />)}</div>
          ) : error ? (
            <div className="ne-empty"><p>Could not load certificates.</p><Button variant="outline" onClick={load}>Try again</Button></div>
          ) : CERTS.length === 0 ? (
            <div className="ne-empty"><p>Certificates will appear here soon.</p></div>
          ) : (
          <div className="cert-grid">
            {filtered.map(cert => (
              <div key={cert.id} className="cert-card">
                <div className="cert-card__img-wrap" onClick={() => (isPdf(cert) ? window.open(cert.file_url, '_blank', 'noopener') : setLightbox(CERTS.indexOf(cert)))}>
                  {isPdf(cert)
                    ? <div className="cert-card__pdf-icon"><FileText size={40} strokeWidth={1.5} aria-hidden="true" /><span>PDF</span></div>
                    : <img src={src(cert)} alt={cert.title} className="cert-card__img" loading="lazy" />}
                  <div className="cert-card__overlay">
                    <span className="cert-card__view"><Search size={16} aria-hidden="true" /> Click to View</span>
                  </div>
                </div>
                <div className="cert-card__body">
                  {cert.category && <span className="cert-card__type" style={{ background: TYPE_COLORS[cert.category] || '#555' }}>{cert.category}</span>}
                  <h3 className="cert-card__title">{cert.title}</h3>
                  {cert.issued_by && <p className="cert-card__issuer"><Landmark size={16} aria-hidden="true" /> {cert.issued_by}</p>}
                  {cert.description && <p className="cert-card__desc">{cert.description}</p>}
                  <div className="cert-card__footer">
                    {cert.issued_date ? <span className="cert-card__date"><Calendar size={16} aria-hidden="true" /> {cert.issued_date}</span> : <span />}
                    {isPdf(cert)
                      ? <Button variant="secondary" iconRight={<ArrowRight />} href={cert.file_url!} target="_blank">Open PDF</Button>
                      : <Button variant="secondary" iconRight={<ArrowRight />} onClick={() => setLightbox(CERTS.indexOf(cert))}>View Certificate</Button>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox !== null && CERTS[lightbox] && (
        <div className="cert-lightbox" onClick={() => setLightbox(null)}>
          <div className="cert-lightbox__inner" onClick={e => e.stopPropagation()}>
            <button className="cert-lightbox__close" aria-label="Close" onClick={() => setLightbox(null)}><X size={22} /></button>
            <button className="cert-lightbox__nav cert-lightbox__nav--prev"
              onClick={() => setLightbox((lightbox - 1 + CERTS.length) % CERTS.length)}>‹</button>
            {isPdf(CERTS[lightbox])
              ? <iframe src={CERTS[lightbox].file_url} title={CERTS[lightbox].title} className="cert-lightbox__img" style={{ width: '80vw', height: '70vh', background: '#fff' }} />
              : <img src={src(CERTS[lightbox])} alt={CERTS[lightbox].title} className="cert-lightbox__img" />}
            <div className="cert-lightbox__info">
              <h3>{CERTS[lightbox].title}</h3>
              <p>{[CERTS[lightbox].issued_by, CERTS[lightbox].issued_date].filter(Boolean).join(' · ')}</p>
            </div>
            <button className="cert-lightbox__nav cert-lightbox__nav--next"
              onClick={() => setLightbox((lightbox + 1) % CERTS.length)}>›</button>
          </div>
        </div>
      )}
    </div>
  )
}
