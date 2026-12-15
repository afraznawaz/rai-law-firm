import { apiUrl } from '../lib/api'
import { useState, useEffect, Component, ReactNode } from 'react'
import Button from '../components/ui/Button'
import { useLiveVersion } from '../lib/live'
import BackButton from '../components/ui/BackButton'
import { Award, Calendar, FileText, Landmark, RotateCcw, TriangleAlert } from 'lucide-react'

class ErrorBoundary extends Component<
  { children: ReactNode; name: string },
  { hasError: boolean; error: Error | null }
> {
  state = { hasError: false, error: null }
  static getDerivedStateFromError(error: Error) { return { hasError: true, error } }
  componentDidCatch(error: Error, info: { componentStack: string }) { console.error('[CertificatesPage]', error.message, info.componentStack) }
  render() {
    if (this.state.hasError) {
      const err = this.state.error as Error | null
      return (
        <div style={{ padding: '80px 24px', textAlign: 'center', background: '#f8f5ef', minHeight: '60vh' }}>
          <div style={{ fontSize: '3rem', marginBottom: '16px' }}><TriangleAlert size={36} aria-hidden="true" /></div>
          <h2 style={{ color: '#0d3d1e', marginBottom: '12px' }}>Certificates page crashed</h2>
          <p style={{ color: '#666', marginBottom: '16px' }}>Error: {err?.message || 'Unknown error'}</p>
          <Button variant="secondary" icon={<RotateCcw />} onClick={() => this.setState({ hasError: false, error: null })}>Try Again</Button>
        </div>
      )
    }
    return this.props.children
  }
}

interface Cert { id: number; title: string; description: string; file_url: string; issued_by: string; issued_date: string; category: string; created_at: string }
interface Props { onBack: () => void }

function CertificatesPageInner({ onBack }: Props) {
  const [items, setItems] = useState<Cert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Cert | null>(null)

  const isImage = (url: string) => url && /\.(jpg|jpeg|png|webp|gif)$/i.test(url)
  const isPdf = (url: string) => url && /\.pdf$/i.test(url)

  const load = () => {
    setLoading(true); setError(null)
    fetch(apiUrl('/api/certificates'))
      .then(async r => {
        const ct = r.headers.get('content-type') || ''
        if (!r.ok) throw new Error(`API returned ${r.status}`)
        if (!ct.includes('application/json')) {
          const txt = await r.text()
          console.error('Expected JSON, got:', txt.substring(0, 200))
          throw new Error('Server returned non-JSON response')
        }
        return r.json()
      })
      .then(d => { setItems(Array.isArray(d) ? d : []); setLoading(false) })
      .catch(err => { setError(err.message); setLoading(false) })
  }

  const live = useLiveVersion('certificates')
  useEffect(() => { load() }, [live])

  if (selected) {
    return (
      <div className="cert-detail">
        <BackButton onClick={() => setSelected(null)} underNav>Back to Certificates</BackButton>
        <div className="cert-detail__wrap">
          {selected.file_url && isImage(selected.file_url) ? (
            <div className="cert-detail__img"><img src={selected.file_url} alt={selected.title} onError={e => { (e.target as HTMLImageElement).parentElement!.style.display = 'none' }} /></div>
          ) : selected.file_url && isPdf(selected.file_url) ? (
            <div className="cert-detail__pdf"><iframe src={selected.file_url} title={selected.title} /></div>
          ) : (
            <div className="cert-detail__placeholder">
              <div style={{fontSize:'4rem', marginBottom:'12px'}}><Award size={56} strokeWidth={1.4} aria-hidden="true" /></div>
              <div style={{fontFamily:'var(--font-serif)',fontSize:'1.1rem',color:'var(--gold)',textAlign:'center',padding:'0 16px'}}>{selected.title}</div>
            </div>
          )}
          <div className="cert-detail__info">
            {selected.category && <div className="cert-detail__cat">{selected.category}</div>}
            <h1 className="cert-detail__title">{selected.title}</h1>
            {selected.issued_by && <div className="cert-detail__issuer"><Landmark size={16} aria-hidden="true" /> {selected.issued_by}</div>}
            {selected.issued_date && <div className="cert-detail__date"><Calendar size={16} aria-hidden="true" /> Issued: {selected.issued_date}</div>}
            <p className="cert-detail__desc">{selected.description}</p>
            {selected.file_url && <a href={selected.file_url} target="_blank" rel="noopener noreferrer" className="cert-detail__download">{isPdf(selected.file_url) ? 'Open PDF' : 'View Full Certificate'}</a>}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="cert-page">
      <BackButton onClick={onBack} underNav />
      <div className="ne-header">
        <div className="ne-header__text">
          <div className="ne-header__label">Professional Credentials</div>
          <h1 className="ne-header__title">Certificates & Memberships</h1>
          <p className="ne-header__sub">Official certifications and bar memberships of Rai Afraz (Advocate)</p>
        </div>
      </div>
      {loading ? (
        <div className="cert-grid" style={{ padding: '36px 32px', maxWidth: '1200px', margin: '0 auto' }}>{[1,2,3,4,5,6].map(i => <div key={i} className="ne-skeleton" />)}</div>
      ) : error ? (
        <div className="ne-empty"><div style={{ fontSize: '3rem', marginBottom: '12px' }}><TriangleAlert size={36} aria-hidden="true" /></div><p style={{ fontWeight: 700, color: '#c00', marginBottom: '8px' }}>Error loading certificates</p><p style={{ fontSize: '0.85rem', color: '#666', marginBottom: '16px' }}>{error}</p><button className="ne-retry" onClick={load}>Retry</button></div>
      ) : items.length === 0 ? (
        <div className="ne-empty"><div style={{ fontSize: '3rem', marginBottom: '12px' }}><Award size={36} aria-hidden="true" /></div><p>No certificates added yet.</p><p style={{ fontSize: '0.85rem', color: '#888', marginTop: '8px' }}>Go to <strong>/admin</strong> to add certificates.</p></div>
      ) : (
        <div className="cert-grid">
          {items.map(item => (
            <div key={item.id} className="cert-card" onClick={() => setSelected(item)}>
              <div className="cert-card__img">
                {item.file_url && isImage(item.file_url) 
                  ? <img src={item.file_url} alt={item.title} loading="lazy" onError={e => { const t = e.target as HTMLImageElement; t.style.display='none'; t.nextElementSibling?.setAttribute('style','display:flex') }} />
                  : null}
                {item.file_url && isPdf(item.file_url) 
                  ? <div className="cert-card__pdf-icon"><FileText size={40} strokeWidth={1.5} aria-hidden="true" /><span>PDF</span></div>
                  : !item.file_url || (!isImage(item.file_url) && !isPdf(item.file_url))
                    ? <div className="cert-card__no-img"><div className="cert-card__no-img-icon"><Award size={40} strokeWidth={1.5} aria-hidden="true" /></div><div className="cert-card__no-img-title">{item.title}</div><div className="cert-card__no-img-issuer">{item.issued_by}</div></div>
                    : null}
                <div className="ne-card__overlay"><span className="ne-card__view">Click to View</span></div>
              </div>
              <div className="cert-card__body">
                {item.category && <div className="cert-card__cat">{item.category}</div>}
                <h3 className="cert-card__title">{item.title}</h3>
                {item.issued_by && <div className="cert-card__issuer">{item.issued_by}</div>}
                {item.issued_date && <div className="cert-card__date"><Calendar size={16} aria-hidden="true" /> {item.issued_date}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function CertificatesPage({ onBack }: Props) {
  return <ErrorBoundary name="CertificatesPage"><CertificatesPageInner onBack={onBack} /></ErrorBoundary>
}
