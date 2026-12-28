import { WhatsAppIcon } from '../components/SocialIcons'
import { apiUrl } from '../lib/api'
import { useState, useEffect } from 'react'
import Button from '../components/ui/Button'
import { useLiveVersion } from '../lib/live'
import { useSeo } from '../lib/cms'
import BackButton from '../components/ui/BackButton'
import { ArrowRight, CircleCheck, Landmark, MapPin, Phone, Plus, Scale, Search } from 'lucide-react'

interface Lawyer {
  id: number
  full_name: string
  city: string
  specialization: string
  experience_years: number
  bar_council: string
  bar_number: string
  bio: string
  profile_photo_url: string
  court_levels: string
  languages: string
  current_firm: string
  designation: string
  fee_range: string
  available_for_consultation: boolean
  created_at: string
}

const CITIES = ['All Cities', 'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Other']
const AREAS = ['All Areas', 'Tax Law', 'Criminal Law', 'Civil Litigation', 'Family Law', 'Corporate Law', 'Constitutional Law', 'Property & Revenue Law', 'Intellectual Property', 'Cybercrime & FIA', 'Environmental Law', 'Banking & Finance', 'Labour Law', 'General Practice']

/** `id` is the lawyer in the address (/lawyers/<id>), if any. */
export default function LawyerList({ id }: { id: string | null }) {
  const [lawyers, setLawyers] = useState<Lawyer[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [cityFilter, setCityFilter] = useState('All Cities')
  const [areaFilter, setAreaFilter] = useState('All Areas')
  const [search, setSearch] = useState('')
  const live = useLiveVersion('lawyer-auth')

  useEffect(() => {
    fetch(apiUrl('/api/lawyer-auth'))
      .then(r => { if (!r.ok) throw new Error(); return r.json() })
      .then(d => { setLawyers(Array.isArray(d) ? d : []); setFailed(false) })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [live])

  const filtered = lawyers.filter(l => {
    const matchCity = cityFilter === 'All Cities' || l.city === cityFilter
    const matchArea = areaFilter === 'All Areas' || (l.specialization || '').includes(areaFilter)
    const matchSearch = !search || l.full_name.toLowerCase().includes(search.toLowerCase()) || (l.specialization || '').toLowerCase().includes(search.toLowerCase())
    return matchCity && matchArea && matchSearch
  })

  const selected = id ? lawyers.find(l => String(l.id) === id) : null
  useSeo(id && selected
    ? { title: `${selected.full_name}, ${selected.city}`, description: selected.bio?.slice(0, 300), url: `/lawyers/${selected.id}`, type: 'website' }
    : { title: 'Lawyer Directory', description: 'Find a registered lawyer in Pakistan by city and practice area.', url: '/lawyers', type: 'website' })

  if (id && !selected) return (
    <div className="ll-page">
      <BackButton href="/lawyers">Back to Lawyers</BackButton>
      {loading ? <div className="blog-post-loading"><div className="blog-post-spinner" /></div>
        : <div className="cms-public-state"><h2>{failed ? 'Something went wrong' : 'Lawyer not found'}</h2><p>{failed ? 'The directory could not be loaded. Please refresh the page.' : 'This lawyer is not listed in the directory any more.'}</p></div>}
    </div>
  )

  if (selected) {
    return (
      <div className="ll-detail">
        <div className="ll-detail__nav">
          <BackButton href="/lawyers">Back to Lawyers</BackButton>
        </div>
        <div className="ll-detail__wrap">
          <div className="ll-detail__hero">
            <div className="ll-detail__avatar">
              {selected.profile_photo_url
                ? <img src={selected.profile_photo_url} alt={selected.full_name} />
                : <span>{selected.full_name.charAt(0)}</span>}
            </div>
            <div className="ll-detail__hero-info">
              <h1 className="ll-detail__name">{selected.full_name}</h1>
              <p className="ll-detail__designation">{selected.designation || 'Advocate'}</p>
              <p className="ll-detail__firm">{selected.current_firm}</p>
              <div className="ll-detail__tags">
                {(selected.specialization || '').split(',').map((s, i) => (
                  <span key={i} className="ll-detail__tag">{s.trim()}</span>
                ))}
              </div>
              {selected.available_for_consultation && (
                <div className="ll-detail__avail"><CircleCheck size={16} aria-hidden="true" /> Available for Online Consultation</div>
              )}
            </div>
          </div>
          <div className="ll-detail__body">
            <div className="ll-detail__col">
              <div className="ll-detail__section">
                <h3>Professional Details</h3>
                <div className="ll-detail__info-grid">
                  <div><span>Bar Council</span><strong>{selected.bar_council}</strong></div>
                  <div><span>Bar Reg. No.</span><strong>{selected.bar_number}</strong></div>
                  <div><span>Experience</span><strong>{selected.experience_years}+ Years</strong></div>
                  <div><span>City</span><strong>{selected.city}</strong></div>
                  {selected.court_levels && <div><span>Courts</span><strong>{selected.court_levels}</strong></div>}
                  {selected.languages && <div><span>Languages</span><strong>{selected.languages}</strong></div>}
                  {selected.fee_range && <div><span>Fee Range</span><strong>{selected.fee_range}</strong></div>}
                </div>
              </div>
              {selected.bio && (
                <div className="ll-detail__section">
                  <h3>About</h3>
                  <p className="ll-detail__bio">{selected.bio}</p>
                </div>
              )}
            </div>
            <div className="ll-detail__sidebar">
              <div className="ll-detail__contact-card">
                <h3>Get in Touch</h3>
                <Button variant="whatsapp" fullWidth icon={<WhatsAppIcon />} href="https://wa.me/923394249807" target="_blank">WhatsApp Us</Button>
                <Button variant="primary" fullWidth icon={<Phone />} href="tel:+923044840937">Call Office</Button>
                <div className="ll-detail__note">Contact via RAI & Associates office for verified lawyer connections</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="ll-page">
      <BackButton />
      <div className="ll-header">
        <div className="ll-header__text">
          <h1 className="ll-header__title">Lawyer Directory</h1>
          <p className="ll-header__sub">Find verified legal professionals registered with RAI & Associates network</p>
        </div>
        <Button variant="primary" icon={<Plus />} href="/register">Register as Lawyer</Button>
      </div>

      {/* Filters */}
      <div className="ll-filters">
        <div className="ll-search">
          <span><Search size={16} aria-hidden="true" /></span>
          <input placeholder="Search by name or practice area..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select value={cityFilter} onChange={e => setCityFilter(e.target.value)}>
          {CITIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={areaFilter} onChange={e => setAreaFilter(e.target.value)}>
          {AREAS.map(a => <option key={a}>{a}</option>)}
        </select>
      </div>

      <div className="ll-count">{filtered.length} lawyer{filtered.length !== 1 ? 's' : ''} found</div>

      {loading ? (
        <div className="ll-loading">
          {[1,2,3,4,5,6].map(i => <div key={i} className="ll-skeleton" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="ll-empty">
          <div className="ll-empty__icon"><Scale size={44} strokeWidth={1.4} aria-hidden="true" /></div>
          <h3>{failed ? 'The directory could not be loaded' : 'No Lawyers Found'}</h3>
          <p>{failed ? 'Please refresh the page to try again.' : 'No verified lawyers match your search. Try different filters or be the first to register!'}</p>
          <Button variant="primary" href="/register">Register as a Lawyer</Button>
        </div>
      ) : (
        <div className="ll-grid">
          {filtered.map(l => (
            <a key={l.id} href={`/lawyers/${l.id}`} className="ll-card">
              <div className="ll-card__top">
                <div className="ll-card__avatar">
                  {l.profile_photo_url
                    ? <img src={l.profile_photo_url} alt={l.full_name} />
                    : <span>{l.full_name.charAt(0)}</span>}
                </div>
                <div className="ll-card__info">
                  <h3 className="ll-card__name">{l.full_name}</h3>
                  <p className="ll-card__desig">{l.designation || 'Advocate'} {l.current_firm ? `· ${l.current_firm}` : ''}</p>
                  <p className="ll-card__city"><MapPin size={16} aria-hidden="true" /> {l.city}</p>
                </div>
                {l.available_for_consultation && <div className="ll-card__online" title="Available Online"></div>}
              </div>
              <div className="ll-card__areas">
                {(l.specialization || '').split(',').slice(0, 3).map((s, i) => (
                  <span key={i} className="ll-card__area">{s.trim()}</span>
                ))}
              </div>
              <div className="ll-card__meta">
                <span><Scale size={16} aria-hidden="true" /> {l.experience_years}+ yrs</span>
                <span><Landmark size={16} aria-hidden="true" /> {(l.bar_council || '').replace(' Bar Council', '').replace(' Bar Association', '')}</span>
              </div>
              <Button asLabel variant="secondary" iconRight={<ArrowRight />}>View Profile</Button>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
