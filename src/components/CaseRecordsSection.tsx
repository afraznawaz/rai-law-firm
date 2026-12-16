// "Case Laws" grid on the Memberships & Case Record page. Content comes from
// the admin CMS (Case Records); markup and classes are the site's originals.
import { useEffect, useState } from 'react'
import { Calendar, CircleCheck, FileText, Landmark, Scale, Search, Users } from 'lucide-react'
import Button from './ui/Button'
import { fetchPublic } from '../lib/cms'
import { useLiveVersion } from '../lib/live'

interface CaseRecord {
  id: number; title: string; court?: string; parties?: string; decision_date?: string; judges?: string
  outcome?: string; category?: string; summary?: string; image_url?: string; file_url?: string
}

export default function CaseRecordsSection({ onOpenImage }: { onOpenImage: (src: string) => void }) {
  const [items, setItems] = useState<CaseRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [reloadKey, setReloadKey] = useState(0)
  const live = useLiveVersion('case-records')
  const load = () => { setLoading(true); setError(''); setReloadKey(k => k + 1) }
  useEffect(() => {
    fetchPublic<CaseRecord>('/api/case-records').then(setItems).catch(e => setError(e.message)).finally(() => setLoading(false))
  }, [reloadKey, live])

  if (loading) return <div className="ra-caselaws__grid">{[1, 2, 3].map(i => <div key={i} className="ra-blog__skeleton" />)}</div>
  if (error) return <div className="ra-blog__empty">Could not load case records. <Button variant="outline" onClick={load}>Try again</Button></div>
  if (!items.length) return <div className="ra-blog__empty">Case records will appear here soon.</div>

  return (
    <div className="ra-caselaws__grid">
      {items.map(c => (
        <div key={c.id} className="ra-caselaw-card">
          {c.image_url && (
            <div className="ra-caselaw-card__img-wrap" onClick={() => onOpenImage(c.image_url!)}>
              <img src={c.image_url} alt={c.title} className="ra-caselaw-card__img" loading="lazy"
                onError={e => { const w = e.currentTarget.parentElement; if (w) w.style.display = 'none' }} />
              <div className="ra-caselaw-card__overlay">
                <span className="ra-icon-text"><Search size={16} /> View Full Document</span>
              </div>
            </div>
          )}
          <div className="ra-caselaw-card__body">
            {c.category && <div className="ra-caselaw-card__cat">{c.category}</div>}
            <h3 className="ra-caselaw-card__title">{c.title}</h3>
            {c.court && <div className="ra-caselaw-card__court ra-icon-text"><Landmark size={15} /> {c.court}</div>}
            {c.parties && <div className="ra-caselaw-card__parties ra-icon-text"><Users size={15} /> {c.parties}</div>}
            {c.decision_date && <div className="ra-caselaw-card__date ra-icon-text"><Calendar size={15} /> {c.decision_date}</div>}
            {c.judges && <div className="ra-caselaw-card__judges ra-icon-text"><Scale size={15} /> {c.judges}</div>}
            {c.outcome && <div className="ra-caselaw-card__outcome ra-icon-text"><CircleCheck size={15} /> {c.outcome}</div>}
            {c.summary && <p className="ra-caselaw-card__parties" style={{ marginTop: 8 }}>{c.summary}</p>}
            {c.file_url && <div style={{ marginTop: 12 }}><Button variant="outline" icon={<FileText />} href={c.file_url} target="_blank">Open Judgment PDF</Button></div>}
          </div>
        </div>
      ))}
    </div>
  )
}
