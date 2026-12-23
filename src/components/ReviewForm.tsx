// "Leave a review" dialog for Explore › Client Reviews. The review is saved as
// pending and only appears on the website after the firm approves it.
import { useEffect, useRef, useState } from 'react'
import { Star, X, Loader2, Send, CircleCheck } from 'lucide-react'
import Button from './ui/Button'
import { apiUrl } from '../lib/api'
import '../styles/review-form.css'

const SERVICES = ['Tax Law', 'Corporate Law', 'Cybercrime & FIA', 'Civil Litigation', 'Family Law', 'Criminal Law', 'Intellectual Property', 'Other']
type Errors = Partial<Record<'name' | 'rating' | 'review' | 'email' | 'form', string>>

export default function ReviewForm({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: '', city: '', service: '', rating: 0, review: '', email: '', hp_check: '' })
  const [hover, setHover] = useState(0)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const first = useRef<HTMLInputElement>(null)
  // The parent re-renders often (review slider), so keep the latest onClose in a
  // ref and set up focus and the Escape key only once.
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])

  useEffect(() => {
    first.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current() }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = overflow }
  }, [])

  const set = (k: keyof typeof form, v: string | number) => { setForm(f => ({ ...f, [k]: v })); setErrors(e => ({ ...e, [k]: undefined, form: undefined })) }

  const check = (): Errors => {
    const e: Errors = {}
    if (!form.name.trim()) e.name = 'Please enter your name'
    if (!form.rating) e.rating = 'Please choose a rating'
    if (form.review.trim().length < 20) e.review = 'Please write at least 20 characters'
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Please enter a valid email, or leave it empty'
    return e
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const e = check(); setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const r = await fetch(apiUrl('/api/review-submissions'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, name: form.name.trim(), city: form.city.trim(), review: form.review.trim(), email: form.email.trim() }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) setErrors({ ...(d.fields || {}), form: d.error || 'Your review could not be sent. Please try again.' })
      else setDone(true)
    } catch { setErrors({ form: 'Your review could not be sent. Check your connection and try again.' }) }
    setBusy(false)
  }

  return (
    <div className="rf-overlay" onClick={onClose}>
      <div className="rf-box" role="dialog" aria-modal="true" aria-labelledby="rf-title" onClick={e => e.stopPropagation()}>
        <button type="button" className="rf-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {done ? (
          <div className="rf-done">
            <CircleCheck size={44} aria-hidden="true" />
            <h3 id="rf-title">Thank you for your review</h3>
            <p>It will appear on this page once the firm has approved it.</p>
            <Button variant="primary" onClick={onClose}>Close</Button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h3 id="rf-title">Leave a review</h3>
            <p className="rf-sub">Tell others about your experience with RAI &amp; Associates. Reviews are published after approval.</p>

            <fieldset className="rf-field">
              <legend>Your rating <span className="rf-req">*</span></legend>
              <div className="rf-stars" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button key={n} type="button" aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={form.rating === n}
                    className={(hover || form.rating) >= n ? 'on' : ''} onMouseEnter={() => setHover(n)} onClick={() => set('rating', n)}>
                    <Star size={30} fill="currentColor" />
                  </button>
                ))}
              </div>
              {errors.rating && <span className="rf-err">{errors.rating}</span>}
            </fieldset>

            <div className="rf-grid">
              <label className="rf-field"><span>Your name <span className="rf-req">*</span></span>
                <input ref={first} value={form.name} maxLength={120} onChange={e => set('name', e.target.value)} aria-invalid={!!errors.name} autoComplete="name" />
                {errors.name && <span className="rf-err">{errors.name}</span>}
              </label>
              <label className="rf-field"><span>City</span>
                <input value={form.city} maxLength={120} onChange={e => set('city', e.target.value)} autoComplete="address-level2" />
              </label>
            </div>
            <label className="rf-field"><span>Service you used</span>
              <select value={form.service} onChange={e => set('service', e.target.value)}>
                <option value="">Choose…</option>
                {SERVICES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="rf-field"><span>Your review <span className="rf-req">*</span></span>
              <textarea rows={5} value={form.review} maxLength={2000} onChange={e => set('review', e.target.value)} aria-invalid={!!errors.review} />
              <span className="rf-hint">{form.review.trim().length}/2000</span>
              {errors.review && <span className="rf-err">{errors.review}</span>}
            </label>
            <label className="rf-field"><span>Email <span className="rf-opt">(optional, never shown)</span></span>
              <input type="email" value={form.email} maxLength={254} onChange={e => set('email', e.target.value)} aria-invalid={!!errors.email} autoComplete="email" />
              {errors.email && <span className="rf-err">{errors.email}</span>}
            </label>
            {/* Left empty by people; bots fill it in. Its name matches nothing a
                browser autofills (a field called "website" got autofilled). */}
            <input className="rf-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.hp_check} onChange={e => set('hp_check', e.target.value)} name="hp_check" />

            {errors.form && <div className="rf-err rf-err--form" role="alert">{errors.form}</div>}
            <Button type="submit" variant="primary" fullWidth icon={busy ? <Loader2 className="rbtn-spin" /> : <Send />} disabled={busy}>{busy ? 'Sending…' : 'Send review'}</Button>
          </form>
        )}
      </div>
    </div>
  )
}
