import WhatsAppFloat from '../components/WhatsAppFloat'
import { apiUrl } from '../lib/api'
import { useState, useEffect } from 'react'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import { Calendar, FileText, MapPin, Newspaper, PlayCircle, Search, X } from 'lucide-react'
import VideoEmbed from '../components/VideoEmbed'
import { useLiveVersion } from '../lib/live'
import { detectVideo, type VideoInfo } from '../lib/videoEmbed'

interface NewsItem {
  id: number
  title: string
  type: string
  description: string
  image_url: string
  file_url: string
  file_name: string
  file_type: string
  event_date: string
  location: string
  video_url?: string | null
  published: boolean
  created_at: string
}

export default function NewsEvents({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [lightbox, setLightbox] = useState<NewsItem | null>(null)
  const [lightboxIdx, setLightboxIdx] = useState(0)
  const [filter, setFilter] = useState<'all' | 'news' | 'event'>('all')
  const [error, setError] = useState('')

  const [reloadKey, setReloadKey] = useState(0)
  const live = useLiveVersion('news-events')
  const load = () => { setLoading(true); setError(''); setReloadKey(k => k + 1) }
  useEffect(() => {
    fetch(apiUrl('/api/news-events'))
      .then(async r => { if (!r.ok) throw new Error('Could not load news and events.'); return r.json() })
      .then(d => setItems(Array.isArray(d) ? d : []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [reloadKey, live])

  // Picture for a card: its photo, an image attachment, or the video's thumbnail.
  const isImage = (u?: string | null) => !!u && !/\.(pdf|mp4|webm|mov|ogv)($|\?)/i.test(u)
  const thumbOf = (i: NewsItem) => i.image_url || (isImage(i.file_url) ? i.file_url : '') || (i.video_url ? (detectVideo(i.video_url) as VideoInfo).thumbnailUrl : '') || '/uploads/logo-256.webp'
  const isPdfFile = (i: NewsItem) => !!i.file_url && /\.pdf($|\?)/i.test(i.file_url)

  const filtered = filter === 'all' ? items : items.filter(i => i.type === filter)
  const imageItems = filtered

  const openLightbox = (item: NewsItem) => {
    const idx = imageItems.findIndex(i => i.id === item.id)
    setLightboxIdx(idx)
    setLightbox(item)
  }

  const prevImg = () => {
    const newIdx = (lightboxIdx - 1 + imageItems.length) % imageItems.length
    setLightboxIdx(newIdx)
    setLightbox(imageItems[newIdx])
  }

  const nextImg = () => {
    const newIdx = (lightboxIdx + 1) % imageItems.length
    setLightboxIdx(newIdx)
    setLightbox(imageItems[newIdx])
  }

  return (
    <div className="cert-page">
      <BackButton onClick={onBack} />
      <div className="cert-header">
        <div className="ra-container">
          <div className="cert-header__content">
            <div className="ra-section__label">Latest Updates</div>
            <h1 className="cert-header__title">News & Events</h1>
            <div className="ra-divider ra-divider--center" />
            <p className="cert-header__sub">Events, seminars, legal proceedings and activities of Rai & Associates Law Firm</p>
          </div>
        </div>
      </div>

      <div className="cert-body">
        <div className="ra-container">

          {/* Filter Tabs */}
          <div className="ne-filters">
            {(['all','news','event'] as const).map(f => (
              <button key={f} className={`ne-filter-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                {f === 'all' ? 'All' : f === 'news' ? 'Certificates & News' : 'Events & Activities'}
              </button>
            ))}
          </div>

          {error ? (
            <div className="ne-empty"><p>{error}</p><Button variant="outline" onClick={load}>Try again</Button></div>
          ) : loading ? (
            <div className="ne-loading">
              {[1,2,3,4,5,6].map(i => <div key={i} className="ne-skeleton" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="ne-empty">
              <div className="ne-empty__icon"><Newspaper size={44} strokeWidth={1.4} aria-hidden="true" /></div>
              <p>No {filter === 'all' ? 'news or events' : filter} yet. Check back soon!</p>
            </div>
          ) : (
            <div className="ne-gallery">
              {filtered.map(item => (
                <div key={item.id} className="ne-gallery-card" onClick={() => openLightbox(item)}>
                  <div className="ne-gallery-card__img-wrap">
                    <img
                      src={thumbOf(item)}
                      alt={item.title}
                      className="ne-gallery-card__img"
                      loading="lazy"
                      onError={e => { (e.target as HTMLImageElement).src = '/uploads/logo-256.webp' }}
                    />
                    <div className="ne-gallery-card__overlay">
                      <span className="ne-gallery-card__type">{item.type === 'event' ? 'Event' : 'Certificate/News'}</span>
                      <span className="ne-gallery-card__zoom">{item.video_url ? <><PlayCircle size={16} aria-hidden="true" /> Watch Video</> : <><Search size={16} aria-hidden="true" /> Click to View</>}</span>
                    </div>
                  </div>
                  <div className="ne-gallery-card__body">
                    <h3 className="ne-gallery-card__title">{item.title}</h3>
                    <div className="ne-gallery-card__meta">
                      {item.event_date && <span><Calendar size={16} aria-hidden="true" /> {new Date(item.event_date).toLocaleDateString('en-PK', {day:'numeric', month:'short', year:'numeric'})}</span>}
                      {item.location && <span><MapPin size={16} aria-hidden="true" /> {item.location}</span>}
                    </div>
                    {item.description && <p className="ne-gallery-card__desc">{item.description.substring(0, 120)}{item.description.length > 120 ? '...' : ''}</p>}
                    <Button variant="secondary" icon={item.video_url ? <PlayCircle /> : <Search />}>{item.video_url ? 'Watch Video' : 'Click to View Full Image'}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div className="cert-lightbox" onClick={() => setLightbox(null)}>
          <div className="cert-lightbox__inner" onClick={e => e.stopPropagation()}>
            <button className="cert-lightbox__close" aria-label="Close" onClick={() => setLightbox(null)}><X size={22} /></button>
            {lightbox.video_url ? (
              <div style={{ width: 'min(860px, 86vw)' }}><VideoEmbed key={lightbox.id} url={lightbox.video_url} /></div>
            ) : (
              <img
                src={thumbOf(lightbox)}
                alt={lightbox.title}
                className="cert-lightbox__img"
                onError={e => { (e.target as HTMLImageElement).src = '/uploads/logo-256.webp' }}
              />
            )}
            <div className="cert-lightbox__info">
              <h3>{lightbox.title}</h3>
              <div className="cert-lightbox__meta">
                <span>{lightbox.type === 'event' ? 'Event' : 'Certificate/News'}</span>
                {lightbox.event_date && <span><Calendar size={16} aria-hidden="true" /> {new Date(lightbox.event_date).toLocaleDateString('en-PK', {day:'numeric', month:'long', year:'numeric'})}</span>}
                {lightbox.location && <span><MapPin size={16} aria-hidden="true" /> {lightbox.location}</span>}
              </div>
              {lightbox.description && <p className="cert-lightbox__desc">{lightbox.description}</p>}
              {isPdfFile(lightbox) && <Button variant="outline" icon={<FileText />} href={lightbox.file_url} target="_blank">{lightbox.file_name || 'Open attachment'}</Button>}
            </div>
            <button className="cert-lightbox__nav cert-lightbox__nav--prev" onClick={prevImg}>‹</button>
            <button className="cert-lightbox__nav cert-lightbox__nav--next" onClick={nextImg}>›</button>
            <div className="cert-lightbox__counter">{lightboxIdx + 1} / {imageItems.length}</div>
          </div>
        </div>
      )}

      <WhatsAppFloat />
    </div>
  )
}
