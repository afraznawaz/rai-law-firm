import { useState, useEffect } from 'react'
import { Award, Briefcase, Building2, ClipboardList, Globe, GraduationCap, Landmark, Scale, ScrollText, Search, FileText, type LucideIcon } from 'lucide-react'
import Button from './ui/Button'
import { fetchPublic } from '../lib/cms'
import { useLiveVersion } from '../lib/live'

// Memberships grid on the Memberships & Case Record page. Content is managed in
// the admin CMS (Memberships); the card design is the site's original.
const ICONS: Record<string, LucideIcon> = {
  landmark: Landmark, scale: Scale, building: Building2, clipboard: ClipboardList, search: Search,
  globe: Globe, graduation: GraduationCap, award: Award, briefcase: Briefcase, scroll: ScrollText,
}

interface Membership {
  id: number; title: string; reference?: string; description?: string; icon?: string
  highlight?: 'harvard' | 'stanford' | 'intl' | null; image_url?: string; file_url?: string
}

export default function CertificatesSection() {
  const [items, setItems] = useState<Membership[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [reloadKey, setReloadKey] = useState(0)
  const live = useLiveVersion('memberships')
  const load = () => { setLoading(true); setError(''); setReloadKey(k => k + 1) }
  useEffect(() => {
    fetchPublic<Membership>('/api/memberships').then(setItems).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [reloadKey, live])

  if (loading) return <div className="ra-certs__grid">{[1, 2, 3, 4].map(i => <div key={i} className="ra-blog__skeleton" />)}</div>
  if (error) return <div className="ra-blog__empty">Could not load memberships. <Button variant="outline" onClick={load}>Try again</Button></div>
  if (!items.length) return <div className="ra-blog__empty">Memberships will appear here soon.</div>

  return (
    <div className="ra-certs__grid">
      {items.map(c => {
        const Icon = ICONS[c.icon || ''] || ScrollText
        const isPdf = /\.pdf($|\?)/i.test(c.file_url || '')
        return (
          <div key={c.id} className={`ra-cert-card${c.highlight ? ` ra-cert-card--${c.highlight}` : ''}`}>
            {c.image_url && (
              <div className="ra-cert-card__img-wrap">
                <img src={c.image_url} alt={c.title} className="ra-cert-card__img" loading="lazy"
                  onError={e => { (e.target as HTMLImageElement).parentElement!.style.display = 'none' }} />
              </div>
            )}
            <div className="ra-cert-card__badge"><Icon size={30} strokeWidth={1.6} /></div>
            <h3 className="ra-cert-card__title">{c.title}</h3>
            {c.reference && <p className="ra-cert-card__num">{c.reference}</p>}
            {c.description && <p className="ra-cert-card__desc">{c.description}</p>}
            {c.file_url && (
              <Button variant="outline" icon={<FileText />} href={c.file_url} target="_blank">{isPdf ? 'View PDF' : 'View Certificate'}</Button>
            )}
          </div>
        )
      })}
    </div>
  )
}
