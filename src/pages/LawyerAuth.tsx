import { apiUrl } from '../lib/api'
import supabase from '../lib/supabase'
import { LAWYER_OAUTH_KEY } from '../lib/oauth'
import { useEffect, useState } from 'react'
import Button from '../components/ui/Button'
import BackButton from '../components/ui/BackButton'
import { ArrowLeft, ArrowRight, ClipboardList, TriangleAlert, CheckCircle2, Check } from 'lucide-react'
import { checkField, formatCnic, STEP_FIELDS, CURRENT_YEAR } from '../lib/lawyerValidation'

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
    </svg>
  )
}

const PRACTICE_AREAS = ['Tax Law', 'Criminal Law', 'Civil Litigation', 'Family Law', 'Corporate Law', 'Constitutional Law', 'Property & Revenue Law', 'Intellectual Property', 'Cybercrime & FIA', 'Environmental Law', 'Banking & Finance', 'Labour Law', 'Immigration Law', 'General Practice']
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Sialkot', 'Gujranwala', 'Hyderabad', 'Bahawalpur', 'Sargodha', 'Sukkur', 'Larkana', 'Abbottabad', 'Mardan', 'Dera Ghazi Khan', 'Other']
const BAR_COUNCILS = ['Punjab Bar Council', 'Sindh Bar Council', 'KPK Bar Council', 'Balochistan Bar Council', 'Islamabad Bar Council', 'Lahore High Court Bar Association', 'Karachi High Court Bar', 'Supreme Court Bar Association', 'Lahore Tax Bar Association', 'District Bar Lahore', 'District Bar Karachi', 'Other']
const COURT_LEVELS = ['District Courts', 'Sessions Courts', 'High Court', 'Supreme Court', 'Tax Tribunals', 'Banking Courts', 'Family Courts', 'Labour Courts', 'Environmental Tribunal', 'Accountability Courts']
const DEGREES = ['LLB', 'LLM', 'Barrister-at-Law', 'LLD', 'BCom LLB', 'BSc LLB', 'BBA LLB', 'Other']
const LANGUAGES = ['Urdu', 'English', 'Punjabi', 'Sindhi', 'Pashto', 'Balochi', 'Saraiki']

// One login for everyone: an account on the backend's admin list goes to the CMS.
// Returns true when the browser is on its way to /admin.
async function openAdminIfAdmin(token: string): Promise<boolean> {
  let r: Response
  try { r = await fetch(apiUrl('/api/admin-session'), { headers: { Authorization: `Bearer ${token}` } }) } catch { return false }
  if (r.ok) { window.location.assign('/admin'); return true }
  const d = await r.json().catch(() => ({}))
  if (r.status === 403 && /google/i.test(d?.error || '')) {
    await supabase.auth.signOut().catch(() => {})
    throw new Error('Admin accounts sign in with Google. Please use "Continue with Google".')
  }
  return false
}

// Messages for /?login=… links (expired reset link, password just changed).
const LOGIN_NOTE = (() => {
  const v = new URLSearchParams(window.location.search).get('login')
  return v === 'expired' ? { error: 'That password reset link has expired or was already used. Enter your email and click "Forgot password?" for a new one.' }
    : v === 'pwsaved' ? { success: 'Your new password is saved. Sign in with it below.' }
    : {}
})()

export default function LawyerAuth({ mode, onBack, onSuccess }: { mode: 'login' | 'register'; onBack: () => void; onSuccess: (user: any) => void }) {
  const [isLogin, setIsLogin] = useState(mode === 'login')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(LOGIN_NOTE.error || '')
  const [success, setSuccess] = useState(LOGIN_NOTE.success || '')
  const [step, setStep] = useState(1)
  const [selectedCourts, setSelectedCourts] = useState<string[]>([])
  const [selectedLangs, setSelectedLangs] = useState<string[]>(['Urdu', 'English'])
  const [selectedAreas, setSelectedAreas] = useState<string[]>(['General Practice'])

  const [form, setForm] = useState({
    // Login
    email: '', password: '',
    // Step 1 — Personal Info
    full_name: '', father_name: '', cnic: '', dob: '', gender: 'Male',
    phone: '', whatsapp: '', city: 'Lahore', address: '',
    // Step 2 — Professional Info
    bar_council: 'Punjab Bar Council', bar_reg_number: '', enrollment_date: '',
    experience_years: '', current_firm: '', designation: '',
    // Step 3 — Education
    law_degree: 'LLB', university: '', graduation_year: '',
    additional_qualifications: '',
    // Step 4 — Profile
    bio: '', profile_photo_url: '', linkedin: '', website: '', fee_range: '',
    available_for_consultation: 'Yes',
  })

  const f = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))
  const totalSteps = 4

  // Email of the Google account, while a Google user finishes registering.
  const [googleEmail, setGoogleEmail] = useState<string | null>(null)
  // Busy from the start when the page opens on the way back from Google.
  const [googleBusy, setGoogleBusy] = useState(() => { try { return !!sessionStorage.getItem(LAWYER_OAUTH_KEY) } catch { return false } })

  const startGoogle = async () => {
    setError(''); setSuccess(''); setGoogleBusy(true)
    try { sessionStorage.setItem(LAWYER_OAUTH_KEY, isLogin ? 'login' : 'register') } catch { /* private mode */ }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } },
    })
    if (error) {
      try { sessionStorage.removeItem(LAWYER_OAUTH_KEY) } catch { /* ignore */ }
      setError(error.message); setGoogleBusy(false)
    }
  }

  // Password reset for any account (lawyer or admin); the email link opens /admin's
  // "set a new password" page.
  const forgot = async () => {
    setError(''); setSuccess('')
    const addr = form.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { setError('Enter your email above first, then click "Forgot password?".'); return }
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(addr, { redirectTo: `${window.location.origin}/admin` })
    setLoading(false)
    if (error) setError(error.message)
    else setSuccess(`If ${addr} has an account, a password reset link is on its way. Open it on this device.`)
  }

  const leaveGoogle = async () => {
    if (googleEmail) { await supabase.auth.signOut().catch(() => {}); setGoogleEmail(null); f('email', '') }
  }

  // Drop ?login=… from the address bar once its message is shown.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('login')) window.history.replaceState({}, '', window.location.pathname)
  }, [])

  // Back from Google: sign straight in, or finish registration if there is no profile yet.
  useEffect(() => {
    let intent: string | null = null
    try { intent = sessionStorage.getItem(LAWYER_OAUTH_KEY); sessionStorage.removeItem(LAWYER_OAUTH_KEY) } catch { /* ignore */ }
    if (!intent) return
    const urlError = new URLSearchParams(window.location.hash.slice(1) || window.location.search).get('error_description')
    if (window.location.hash || window.location.search) window.history.replaceState({}, '', window.location.pathname)
    ;(async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) throw new Error(urlError || 'Google sign-in was cancelled. Please try again.')
        if (await openAdminIfAdmin(session.access_token)) return
        const res = await fetch(apiUrl('/api/lawyer-auth'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
          body: JSON.stringify({ action: 'google' }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Google sign-in failed. Please try again.')
        if (data.profile) { onSuccess({ user: session.user, session, profile: data.profile }); return }
        const email = session.user.email || ''
        setGoogleEmail(email)
        setForm(p => ({ ...p, email, password: '', full_name: p.full_name || session.user.user_metadata?.full_name || '' }))
        setIsLogin(false); setStep(1)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.')
      } finally { setGoogleBusy(false) }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleArr = (arr: string[], setArr: (a: string[]) => void, val: string) => {
    setArr(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val])
  }

  // ---- Registration field checks, shown under each field as the visitor goes ----
  // A field shows its message once it has been left (blur) or its step's Next was pressed.
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const ctx = { google: !!googleEmail, areas: selectedAreas }
  const fieldError = (k: string) => (touched[k] ? checkField(k, form, ctx) : '')
  const touch = (k: string) => setTouched(t => (t[k] ? t : { ...t, [k]: true }))
  const bind = (k: string) => {
    const msg = fieldError(k)
    return {
      id: `la-${k}`,
      name: k,
      value: (form as Record<string, string>)[k],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        f(k, k === 'cnic' ? formatCnic(e.target.value) : e.target.value),
      onBlur: () => touch(k),
      'aria-invalid': msg ? true : undefined,
      'aria-describedby': msg ? `la-${k}-err` : undefined,
      className: msg ? 'la-input--invalid' : undefined,
    }
  }
  const err = (k: string) => {
    const msg = fieldError(k)
    return msg ? <span id={`la-${k}-err`} className="la-field-error" role="alert">{msg}</span> : null
  }
  const stepErrors = (n: number) => STEP_FIELDS[n].filter(k => checkField(k, form, ctx))
  // Shows every message on a step and moves focus to the first field to fix.
  const flagStep = (n: number) => {
    const bad = stepErrors(n)
    setTouched(t => ({ ...t, ...Object.fromEntries(STEP_FIELDS[n].map(k => [k, true])) }))
    if (bad.length) {
      requestAnimationFrame(() => {
        const el = document.getElementById(`la-${bad[0]}`) || document.querySelector<HTMLElement>(`[data-field="${bad[0]}"] input`)
        el?.focus()
        el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      })
    }
    return bad.length === 0
  }
  const nextStep = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (flagStep(step)) setStep(s => s + 1)
  }
  const submitRegistration = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    // Earlier steps are checked again in case something changed since.
    for (let n = 1; n <= totalSteps; n++) {
      if (stepErrors(n).length) { setStep(n); requestAnimationFrame(() => flagStep(n)); if (n !== step) setError('Please fix the highlighted fields on this step.'); return }
    }
    void handleSubmit(e)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setLoading(true); setError(''); setSuccess('')
    try {
      const payload = {
        action: isLogin ? 'login' : 'register',
        ...form,
        email: form.email.trim(),
        court_levels: selectedCourts.join(', '),
        languages: selectedLangs.join(', '),
        specialization: selectedAreas.join(', '),
        experience_years: parseInt(form.experience_years) || 0,
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (!isLogin && googleEmail) {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) throw new Error('Your Google sign-in has expired. Please sign in with Google again.')
        headers.Authorization = `Bearer ${session.access_token}`
      }
      const res = await fetch(apiUrl('/api/lawyer-auth'), {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')
      if (isLogin) {
        // The server signs in; store that session in the browser's Supabase client
        // so the dashboard can load data and the token refreshes automatically.
        if (data.session?.access_token && data.session?.refresh_token) {
          await supabase.auth.setSession({ access_token: data.session.access_token, refresh_token: data.session.refresh_token })
          if (await openAdminIfAdmin(data.session.access_token)) return
        }
        onSuccess(data)
      } else {
        setSuccess('Registration successful! Your profile is under review. You will be notified once approved.')
        if (googleEmail) { await supabase.auth.signOut().catch(() => {}); setGoogleEmail(null) }
        setTimeout(() => setIsLogin(true), 4000)
      }
    } catch (err: any) {
      setError(err.message)
    } finally { setLoading(false) }
  }

  return (
    <div className={`la-page ${isLogin ? 'la-page--login' : 'la-page--register'}`}>
      <div className="la-wrap">

        <div className="la-box">
          <aside className="la-aside">
            <BackButton onClick={async () => { await leaveGoogle(); onBack() }} />
            <div className="la-aside__brand">
              <img src="/uploads/logo-256.webp" alt="RAI & Associates" className="la-logo" />
              <div className="la-aside__firm">RAI &amp; ASSOCIATES</div>
              <div className="la-aside__sub">Legal Professional Portal</div>
              <div className="la-aside__divider" />
              <ul className="la-aside__list">
                <li><CheckCircle2 size={15} aria-hidden="true" /> Get listed in our Lawyer Directory</li>
                <li><CheckCircle2 size={15} aria-hidden="true" /> Manage your public profile</li>
                <li><CheckCircle2 size={15} aria-hidden="true" /> Receive client enquiries once approved</li>
              </ul>
            </div>
          </aside>

          <div className="la-main">
          <div className="la-header">
            <h1 className="la-title">{isLogin ? 'Lawyer Login' : 'Register as a Lawyer'}</h1>
            <div className="la-tabs">
              <button className={`la-tab ${isLogin ? 'active' : ''}`} onClick={() => { void leaveGoogle(); setIsLogin(true); setStep(1) }}>Login</button>
              <button className={`la-tab ${!isLogin ? 'active' : ''}`} onClick={() => { setIsLogin(false); setStep(1) }}>Register</button>
            </div>
          </div>

          {error && <div className="la-error"><TriangleAlert size={16} aria-hidden="true" /> {error}</div>}
          {success && <div className="la-success">{success}</div>}

          {(isLogin || (step === 1 && !googleEmail)) && (
            <div className="la-google">
              <button type="button" className="la-google__btn" onClick={startGoogle} disabled={googleBusy}>
                <GoogleIcon /> {googleBusy ? 'Connecting to Google…' : isLogin ? 'Continue with Google' : 'Register with Google'}
              </button>
              <div className="la-or"><span>or {isLogin ? 'sign in' : 'register'} with email</span></div>
            </div>
          )}
          {!isLogin && googleEmail && (
            <div className="la-success">Signed in with Google as <strong>{googleEmail}</strong>. Complete the steps below to submit your profile.</div>
          )}

          {/* ===== LOGIN FORM ===== */}
          {isLogin && (
            <form onSubmit={handleSubmit} className="la-form">
              <div className="la-form__group">
                <label>Email Address *</label>
                <input type="email" required placeholder="your@email.com" value={form.email} onChange={e => f('email', e.target.value)} />
              </div>
              <div className="la-form__group">
                <label>Password *</label>
                <input type="password" required placeholder="Your password" value={form.password} onChange={e => f('password', e.target.value)} />
              </div>
              <Button type="submit" variant="primary" fullWidth disabled={loading}>
                {loading ? 'Please wait...' : 'Sign In'}
              </Button>
              <div className="la-forgot"><button type="button" onClick={forgot} disabled={loading}>Forgot password?</button></div>
              <p className="la-switch">Don't have an account? <button type="button" onClick={() => setIsLogin(false)}>Register here</button></p>
            </form>
          )}

          {/* ===== REGISTER FORM — MULTI STEP ===== */}
          {!isLogin && (
            <div className="la-register">
              {/* Progress Steps */}
              <div className="la-steps">
                {['Personal Info', 'Professional', 'Education', 'Profile'].map((s, i) => (
                  <div key={i} className={`la-step ${step > i + 1 ? 'done' : ''} ${step === i + 1 ? 'active' : ''}`}>
                    <div className="la-step__num">{step > i + 1 ? <Check size={14} aria-hidden="true" /> : i + 1}</div>
                    <div className="la-step__label">{s}</div>
                  </div>
                ))}
              </div>

              <form noValidate onSubmit={step === totalSteps ? submitRegistration : nextStep} className="la-form">

                {/* STEP 1 — Personal Info */}
                {step === 1 && (
                  <div className="la-step-content">
                    <h3 className="la-step-title">Personal Information</h3>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-full_name">Full Name (as on CNIC) *</label>
                        <input required autoComplete="name" placeholder="Muhammad Ali Khan" {...bind('full_name')} />
                        {err('full_name')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-father_name">Father's Name *</label>
                        <input required placeholder="Muhammad Usman Khan" {...bind('father_name')} />
                        {err('father_name')}
                      </div>
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-cnic">CNIC Number *</label>
                        <input required inputMode="numeric" maxLength={15} placeholder="35202-1234567-1" {...bind('cnic')} />
                        {err('cnic')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-dob">Date of Birth *</label>
                        <input type="date" required max={new Date().toISOString().slice(0, 10)} {...bind('dob')} />
                        {err('dob')}
                      </div>
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-gender">Gender *</label>
                        <select {...bind('gender')}>
                          <option>Male</option><option>Female</option><option>Other</option>
                        </select>
                                              </div>
                      <div className="la-form__group">
                        <label htmlFor="la-city">City *</label>
                        <select required {...bind('city')}>
                          {CITIES.map(c => <option key={c}>{c}</option>)}
                        </select>
                        {err('city')}
                      </div>
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-phone">Phone Number *</label>
                        <input type="tel" required autoComplete="tel" placeholder="0300-1234567" {...bind('phone')} />
                        {err('phone')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-whatsapp">WhatsApp Number</label>
                        <input type="tel" placeholder="e.g. 0321-7654321" {...bind('whatsapp')} />
                        {err('whatsapp')}
                      </div>
                    </div>
                    <div className="la-form__group">
                      <label htmlFor="la-address">Office / Chamber Address</label>
                      <input placeholder="Room 5, District Courts, Lahore" {...bind('address')} />
                      {err('address')}
                    </div>
                    {!googleEmail && (
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-email">Email Address *</label>
                        <input type="email" required autoComplete="email" placeholder="lawyer@email.com" {...bind('email')} />
                        {err('email')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-password">Password *</label>
                        <input type="password" required minLength={8} autoComplete="new-password" placeholder="Min 8, letters + numbers" {...bind('password')} />
                        {err('password')}
                      </div>
                    </div>
                    )}
                  </div>
                )}

                {/* STEP 2 — Professional Info */}
                {step === 2 && (
                  <div className="la-step-content">
                    <h3 className="la-step-title">Professional Information</h3>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-bar_council">Bar Council / Association *</label>
                        <select required {...bind('bar_council')}>
                          {BAR_COUNCILS.map(b => <option key={b}>{b}</option>)}
                        </select>
                        {err('bar_council')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-bar_reg_number">Bar Registration Number *</label>
                        <input required placeholder="e.g. 144840" {...bind('bar_reg_number')} />
                        {err('bar_reg_number')}
                      </div>
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-enrollment_date">Enrollment Date</label>
                        <input type="date" {...bind('enrollment_date')} />
                        {err('enrollment_date')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-experience_years">Years of Experience *</label>
                        <input type="number" required min="0" max="60" placeholder="e.g. 10" {...bind('experience_years')} />
                        {err('experience_years')}
                      </div>
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-current_firm">Current Law Firm / Chamber</label>
                        <input placeholder="e.g. RAI & Associates" {...bind('current_firm')} />
                        {err('current_firm')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-designation">Designation</label>
                        <input placeholder="e.g. Senior Advocate" {...bind('designation')} />
                        {err('designation')}
                      </div>
                    </div>
                    <div className="la-form__group" data-field="practice_areas">
                      <label id="la-practice_areas-label">Practice Areas * (Select all that apply)</label>
                      <div className="la-checkboxes" role="group" aria-labelledby="la-practice_areas-label" aria-describedby={fieldError('practice_areas') ? 'la-practice_areas-err' : undefined}>
                        {PRACTICE_AREAS.map(a => (
                          <label key={a} className={`la-checkbox ${selectedAreas.includes(a) ? 'checked' : ''}`}>
                            <input type="checkbox" checked={selectedAreas.includes(a)} onChange={() => { touch('practice_areas'); toggleArr(selectedAreas, setSelectedAreas, a) }} />
                            {a}
                          </label>
                        ))}
                      </div>
                      {err('practice_areas')}
                    </div>
                    <div className="la-form__group">
                      <label>Court Levels (Select all that apply)</label>
                      <div className="la-checkboxes">
                        {COURT_LEVELS.map(c => (
                          <label key={c} className={`la-checkbox ${selectedCourts.includes(c) ? 'checked' : ''}`}>
                            <input type="checkbox" checked={selectedCourts.includes(c)} onChange={() => toggleArr(selectedCourts, setSelectedCourts, c)} />
                            {c}
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3 — Education */}
                {step === 3 && (
                  <div className="la-step-content">
                    <h3 className="la-step-title">Education & Qualifications</h3>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-law_degree">Law Degree *</label>
                        <select required {...bind('law_degree')}>
                          {DEGREES.map(d => <option key={d}>{d}</option>)}
                        </select>
                        {err('law_degree')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-graduation_year">Graduation Year *</label>
                        <input type="number" required min="1970" max={CURRENT_YEAR} placeholder="e.g. 2010" {...bind('graduation_year')} />
                        {err('graduation_year')}
                      </div>
                    </div>
                    <div className="la-form__group">
                      <label htmlFor="la-university">University / Law School *</label>
                      <input required placeholder="e.g. University of Punjab, Lahore" {...bind('university')} />
                      {err('university')}
                    </div>
                    <div className="la-form__group">
                      <label htmlFor="la-additional_qualifications">Additional Qualifications / Certifications</label>
                      <textarea rows={3} placeholder="e.g. LLM from University of London, HarvardX Contract Law Certificate..." {...bind('additional_qualifications')} />
                      {err('additional_qualifications')}
                    </div>
                    <div className="la-form__group">
                      <label>Languages (Select all that apply)</label>
                      <div className="la-checkboxes">
                        {LANGUAGES.map(l => (
                          <label key={l} className={`la-checkbox ${selectedLangs.includes(l) ? 'checked' : ''}`}>
                            <input type="checkbox" checked={selectedLangs.includes(l)} onChange={() => toggleArr(selectedLangs, setSelectedLangs, l)} />
                            {l}
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4 — Profile */}
                {step === 4 && (
                  <div className="la-step-content">
                    <h3 className="la-step-title">Public Profile</h3>
                    <div className="la-form__group">
                      <label htmlFor="la-bio">Professional Bio *</label>
                      <textarea required rows={4} placeholder="Write a brief professional bio — your experience, expertise, notable cases, and approach to law..." {...bind('bio')} />
                      {err('bio')}
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-fee_range">Consultation Fee Range</label>
                        <input placeholder="e.g. Rs. 2,000 - 5,000 per session" {...bind('fee_range')} />
                        {err('fee_range')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-available_for_consultation">Available for Online Consultation?</label>
                        <select {...bind('available_for_consultation')}>
                          <option>Yes</option><option>No</option>
                        </select>
                                              </div>
                    </div>
                    <div className="la-form__row">
                      <div className="la-form__group">
                        <label htmlFor="la-linkedin">LinkedIn Profile URL</label>
                        <input placeholder="https://linkedin.com/in/yourname" {...bind('linkedin')} />
                        {err('linkedin')}
                      </div>
                      <div className="la-form__group">
                        <label htmlFor="la-website">Personal Website</label>
                        <input placeholder="https://yourwebsite.com" {...bind('website')} />
                        {err('website')}
                      </div>
                    </div>
                    <div className="la-notice">
                      <strong><ClipboardList size={16} aria-hidden="true" /> Note:</strong> Your profile will be reviewed by our team before being published on the Lawyer Directory. You will receive an email confirmation once approved.
                    </div>
                  </div>
                )}

                {/* Navigation Buttons */}
                {/* Keep focus in the field on mouse press, so a message appearing on blur
                    can't shift the button away before the click lands. */}
                <div className="la-nav-btns" onMouseDown={e => e.preventDefault()}>
                  {step > 1 && (
                    <Button type="button" variant="outline" onClick={() => setStep(s => s - 1)} icon={<ArrowLeft />}>Previous</Button>
                  )}
                  <Button type="submit" variant="primary" disabled={loading} iconRight={!loading && step < totalSteps ? <ArrowRight /> : undefined}>
                    {loading ? 'Please wait...' : step === totalSteps ? 'Submit Registration' : 'Next'}
                  </Button>
                </div>

                <p className="la-switch">Already registered? <button type="button" onClick={() => { setIsLogin(true); setStep(1) }}>Login here</button></p>
              </form>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  )
}
