import { WhatsAppIcon } from '../components/SocialIcons'
import { apiUrl } from '../lib/api'
import { useState, useEffect } from 'react'
import supabase from '../lib/supabase'
import { navigate } from '../lib/router'
import { markLawyer, signOut } from '../lib/session'
import { useSeo } from '../lib/cms'
import Button from '../components/ui/Button'
import { checkField, PRACTICE_AREAS, CITIES } from '../lib/lawyerValidation'

const VERIFY_EMAIL = 'afrazrai4457@gmail.com'
import { ArrowRight, Bell, Calendar, CircleCheck, CircleX, Eye, Gem, Globe, Inbox, Landmark, LayoutDashboard, LogOut, Mail, Menu, MessageCircle, Moon, Pencil, Phone, Save, Scale, Settings, Star, Sun, User, type LucideIcon } from 'lucide-react'

const NAV_ITEMS: { id: string; icon: LucideIcon; label: string }[] = [
  { id: 'overview', icon: LayoutDashboard, label: 'Overview' },
  { id: 'profile', icon: User, label: 'My Profile' },
  { id: 'leads', icon: Inbox, label: 'Client Leads' },
  { id: 'appointments', icon: Calendar, label: 'Appointments' },
  { id: 'blog', icon: Pencil, label: 'My Articles' },
  { id: 'membership', icon: Gem, label: 'Membership' },
  { id: 'verification', icon: CircleCheck, label: 'Verification' },
  { id: 'settings', icon: Settings, label: 'Settings' },
]

export default function LawyerDashboard() {
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const [user, setUser] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [leads, setLeads] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [availability, setAvailability] = useState('Yes')
  const [editProfile, setEditProfile] = useState<any>(null)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [loadError, setLoadError] = useState('')
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [settingsMsg, setSettingsMsg] = useState('')
  const [showNotif, setShowNotif] = useState(false)

  useSeo({ title: 'Lawyer Dashboard', url: '/dashboard', type: 'website', noindex: true })

  const logout = async () => { await signOut(); navigate('/') }

  const approved = !!profile?.approved
  const statusLabel = approved ? 'Approved' : profile?.status === 'rejected' ? 'Not approved' : profile?.status === 'suspended' ? 'Suspended' : 'Pending review'
  // Notifications come from the account's real state, newest first.
  const notifications = [
    ...(leads[0] ? [{ id: 'lead', text: `Latest client enquiry from ${leads[0].name || 'a client'}`, time: new Date(leads[0].created_at).toLocaleDateString('en-PK'), read: false }] : []),
    approved
      ? { id: 'status', text: 'Your profile is approved and listed in the Lawyer Directory', time: '', read: true }
      : profile?.status === 'suspended' || profile?.status === 'rejected'
        ? { id: 'status', text: `Your profile is ${profile.status}. Contact the firm for details.`, time: '', read: false }
        : { id: 'status', text: 'Your profile is waiting for approval by the firm', time: '', read: false },
  ]

  useEffect(() => {
    supabase.auth.getSession().then((d: any) => {
      const session = d.data?.session
      setUser(session?.user ?? null)
      if (session?.user) fetchData(session.access_token)
      else navigate('/login', { replace: true })
    })
    // Signed out in another tab.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: string) => { if (event === 'SIGNED_OUT') navigate('/login', { replace: true }) })
    return () => subscription.unsubscribe()
  }, [])

  const fetchData = async (token: string) => {
    setLoading(true)
    try {
      const [profileRes, leadsRes] = await Promise.all([
        fetch(apiUrl('/api/lawyer-dashboard?action=profile'), { headers: { Authorization: `Bearer ${token}` } }),
        fetch(apiUrl('/api/lawyer-dashboard?action=leads'), { headers: { Authorization: `Bearer ${token}` } }),
      ])
      const profileData = await profileRes.json().catch(() => ({}))
      const leadsData = await leadsRes.json().catch(() => [])
      // Signed in, but not registered as a lawyer yet (for example an account made to comment).
      if (profileRes.status === 404) { markLawyer(false); navigate('/register', { replace: true }); return }
      if (!profileRes.ok) { setLoadError(profileData?.error || 'Your profile could not be loaded. Please try again.'); return }
      markLawyer(true)
      setProfile(profileData)
      setEditProfile(toEdit(profileData))
      setAvailability(profileData?.available_for_consultation ? 'Yes' : 'No')
      setLeads(leadsRes.ok && Array.isArray(leadsData) ? leadsData : [])
    } catch (e) { console.error(e); setLoadError('Your profile could not be loaded. Check your connection and try again.') }
    finally { setLoading(false) }
  }

  // The profile form works on strings, like the registration form.
  const toEdit = (p: any) => ({
    phone: p?.phone || '', whatsapp: p?.whatsapp || '', city: p?.city || '', address: p?.address || '',
    bio: p?.bio || '', experience_years: p?.experience_years != null ? String(p.experience_years) : '',
    current_firm: p?.current_firm || '', designation: p?.designation || '', fee_range: p?.fee_range || '',
    profile_photo_url: p?.profile_photo_url || '', linkedin: p?.linkedin || '', website: p?.website || '',
    available_for_consultation: p?.available_for_consultation ? 'Yes' : 'No', dob: p?.dob || '',
  })
  const areas: string[] = (editProfile?.specialization ?? profile?.specialization ?? '').split(',').map((a: string) => a.trim()).filter(Boolean)
  const setAreas = (next: string[]) => { setTouched(t => ({ ...t, practice_areas: true })); setEditProfile((e: any) => ({ ...e, specialization: next.join(', ') })) }
  const EDIT_FIELDS = ['phone', 'whatsapp', 'city', 'address', 'experience_years', 'current_firm', 'designation', 'practice_areas', 'bio', 'fee_range', 'linkedin', 'website', 'profile_photo_url']
  const fieldMsg = (k: string) => {
    if (!editProfile || !touched[k]) return ''
    if (k === 'profile_photo_url') { const v = (editProfile.profile_photo_url || '').trim(); return v && !/^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i.test(v) ? 'Enter a full link starting with https://' : '' }
    if (k === 'city') return (editProfile.city || '').trim() ? '' : 'City is required'
    return checkField(k, editProfile, { google: true, areas })
  }
  const edit = (k: string) => {
    const msg = fieldMsg(k)
    return {
      id: `ld-${k}`, value: editProfile?.[k] ?? '',
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setEditProfile((p: any) => ({ ...p, [k]: e.target.value })),
      onBlur: () => setTouched(t => (t[k] ? t : { ...t, [k]: true })),
      'aria-invalid': msg ? true : undefined,
      'aria-describedby': msg ? `ld-${k}-err` : undefined,
      className: msg ? 'la-input--invalid' : undefined,
    }
  }
  const fieldErr = (k: string) => { const m = fieldMsg(k); return m ? <span id={`ld-${k}-err`} className="la-field-error" role="alert">{m}</span> : null }

  const handleSaveProfile = async () => {
    setTouched(Object.fromEntries(EDIT_FIELDS.map(k => [k, true])))
    const bad = EDIT_FIELDS.find(k => {
      if (k === 'profile_photo_url') { const v = (editProfile.profile_photo_url || '').trim(); return v && !/^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/i.test(v) }
      if (k === 'city') return !(editProfile.city || '').trim()
      return !!checkField(k, editProfile, { google: true, areas })
    })
    if (bad) {
      setSaveMsg({ ok: false, text: 'Please fix the highlighted fields.' })
      requestAnimationFrame(() => { const el = document.getElementById(`ld-${bad}`) || document.querySelector<HTMLElement>('[data-field="practice_areas"] input'); el?.focus(); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }) })
      return
    }
    setSaving(true); setSaveMsg(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(apiUrl('/api/lawyer-dashboard'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: 'profile', ...editProfile, specialization: areas.join(', ') })
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) { setSaveMsg({ ok: true, text: 'Profile saved.' }); setProfile(data); setEditProfile(toEdit(data)); setAvailability(data.available_for_consultation ? 'Yes' : 'No'); setTouched({}) }
      else setSaveMsg({ ok: false, text: data.error || 'Your changes could not be saved. Please try again.' })
    } catch { setSaveMsg({ ok: false, text: 'Your changes could not be saved. Check your connection and try again.' }) }
    setSaving(false)
  }

  const toggleAvailability = async () => {
    const prev = availability
    const newStatus = prev === 'Yes' ? 'No' : 'Yes'
    setAvailability(newStatus)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(apiUrl('/api/lawyer-dashboard'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: 'availability', status: newStatus })
      })
      if (!res.ok) throw new Error()
      setProfile((p: any) => ({ ...p, available_for_consultation: newStatus === 'Yes' }))
      setEditProfile((p: any) => (p ? { ...p, available_for_consultation: newStatus } : p))
    } catch { setAvailability(prev) }
  }

  const unreadCount = notifications.filter(n => !n.read).length

  if (loading) return (
    <div className={`ld-root ${darkMode ? 'dark' : ''}`}>
      <div className="ld-loading"><div className="ld-spinner" /><p>Loading dashboard...</p></div>
    </div>
  )

  if (loadError) return (
    <div className={`ld-root ${darkMode ? 'dark' : ''}`}>
      <div className="ld-loading">
        <p>{loadError}</p>
        <Button variant="outline" icon={<LogOut />} onClick={logout}>Sign out</Button>
      </div>
    </div>
  )

  return (
    <div className={`ld-root ${darkMode ? 'dark' : ''}`}>
      {/* Mobile overlay */}
      {sidebarOpen && <div className="ld-overlay" onClick={() => setSidebarOpen(false)} />}

      {/* SIDEBAR */}
      <aside className={`ld-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <a href="/" className="ld-sidebar__logo" title="Go to the website">
          <img src="/uploads/logo-256.webp" alt="" />
          <div>
            <div className="ld-sidebar__firm">R&A Law Firm</div>
            <div className="ld-sidebar__portal">Lawyer Portal</div>
          </div>
        </a>

        {/* Profile mini */}
        <div className="ld-sidebar__profile">
          <div className="ld-sidebar__avatar">
            {profile?.profile_photo_url
              ? <img src={profile.profile_photo_url} alt={profile?.full_name} />
              : <span>{profile?.full_name?.charAt(0) || 'L'}</span>
            }
          </div>
          <div>
            <div className="ld-sidebar__name">{profile?.full_name || 'Advocate'}</div>
            <div className={`ld-sidebar__status ${availability === 'Yes' ? 'online' : 'offline'}`}>
              <span className="ld-sidebar__dot" />
              {availability === 'Yes' ? 'Online' : 'Offline'}
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="ld-sidebar__nav">
          {NAV_ITEMS.map(item => (
            <button key={item.id}
              className={`ld-sidebar__link ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => { setActiveTab(item.id); setSidebarOpen(false) }}>
              <span className="ld-sidebar__link-icon"><item.icon size={18} /></span>
              <span>{item.label}</span>
              {item.id === 'leads' && leads.length > 0 && <span className="ld-badge">{leads.length}</span>}
              {item.id === 'verification' && !approved && <span className="ld-badge ld-badge--warn">!</span>}
            </button>
          ))}
        </nav>

        <div className="ld-sidebar__bottom">
          <a href="/" className="ld-sidebar__link"><span><Globe size={16} aria-hidden="true" /></span><span>View Website</span></a>
          <button className="ld-sidebar__link ld-sidebar__logout" onClick={logout}><span><LogOut size={16} aria-hidden="true" /></span><span>Logout</span></button>
        </div>
      </aside>

      {/* MAIN */}
      <div className="ld-main">
        {/* Topbar */}
        <header className="ld-topbar">
          <button className="ld-topbar__burger" aria-label="Menu" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={22} /></button>
          <div className="ld-topbar__title">
            {NAV_ITEMS.find(n => n.id === activeTab)?.label}
          </div>
          <div className="ld-topbar__right">
            {/* Availability toggle */}
            <button className={`ld-avail-toggle ${availability === 'Yes' ? 'online' : 'offline'}`} onClick={toggleAvailability}>
              <span className="ld-avail-dot" />
              {availability === 'Yes' ? 'Online' : 'Offline'}
            </button>
            {/* Dark mode */}
            <button className="ld-topbar__icon" onClick={() => setDarkMode(!darkMode)} title="Toggle dark mode">
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {/* Notifications */}
            <div className="ld-notif-wrap">
              <button className="ld-topbar__icon" aria-label="Notifications" onClick={() => setShowNotif(!showNotif)}>
                <Bell size={18} />{unreadCount > 0 && <span className="ld-notif-count">{unreadCount}</span>}
              </button>
              {showNotif && (
                <div className="ld-notif-panel">
                  <div className="ld-notif-panel__title">Notifications</div>
                  {notifications.map(n => (
                    <div key={n.id} className={`ld-notif-item ${!n.read ? 'unread' : ''}`}>
                      <p>{n.text}</p>
                      <span>{n.time}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* WhatsApp */}
            <a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="ld-topbar__wa"><MessageCircle size={16} aria-hidden="true" /></a>
          </div>
        </header>

        {/* CONTENT */}
        <div className="ld-content">

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="ld-overview">
              <div className="ld-welcome">
                <div>
                  <h2>Welcome back, {profile?.full_name?.split(' ')[0] || 'Advocate'}!</h2>
                  <p>Here's your dashboard overview</p>
                </div>
                <Button variant="primary" onClick={() => setActiveTab('profile')}>Edit Profile</Button>
              </div>

              {/* Stats */}
              <div className="ld-stats">
                <div className="ld-stat-card">
                  <div className="ld-stat-card__icon"><Eye size={24} aria-hidden="true" /></div>
                  <div className="ld-stat-card__num ld-stat-card__num--text">{statusLabel}</div>
                  <div className="ld-stat-card__label">Profile Status</div>
                </div>
                <div className="ld-stat-card">
                  <div className="ld-stat-card__icon"><Inbox size={24} aria-hidden="true" /></div>
                  <div className="ld-stat-card__num">{leads.length}</div>
                  <div className="ld-stat-card__label">Client Leads</div>
                </div>
                <div className="ld-stat-card">
                  <div className="ld-stat-card__icon"><Scale size={24} aria-hidden="true" /></div>
                  <div className="ld-stat-card__num">{profile?.experience_years || 0}</div>
                  <div className="ld-stat-card__label">Years Experience</div>
                </div>
                <div className="ld-stat-card">
                  <div className="ld-stat-card__icon"><Landmark size={24} aria-hidden="true" /></div>
                  <div className="ld-stat-card__num ld-stat-card__num--text">{profile?.bar_number || 'N/A'}</div>
                  <div className="ld-stat-card__label">Bar Reg. No.</div>
                </div>
              </div>

              {/* Verification Status */}
              <div className="ld-verify-banner">
                <div className="ld-verify-banner__left">
                  <span className={`ld-verify-badge ${approved ? 'verified' : 'pending'}`}>
                    {approved ? 'Verified' : statusLabel}
                  </span>
                  <div>
                    <div className="ld-verify-banner__title">Profile Verification</div>
                    <div className="ld-verify-banner__sub">
                      {approved
                        ? 'Your profile is verified and visible to clients'
                        : profile?.status === 'suspended' || profile?.status === 'rejected' ? `Your profile is ${profile.status}. Contact the firm for details.` : 'The firm is reviewing your registration. Send your bar license to speed this up.'}
                    </div>
                  </div>
                </div>
                {!approved && (
                  <Button variant="outline" iconRight={<ArrowRight />} onClick={() => setActiveTab('verification')}>Complete Verification</Button>
                )}
              </div>

              {/* Recent Leads */}
              <div className="ld-section">
                <div className="ld-section__header">
                  <h3>Recent Client Inquiries</h3>
                  <button className="ld-link" onClick={() => setActiveTab('leads')}>View All <ArrowRight size={14} aria-hidden="true" /></button>
                </div>
                {leads.slice(0, 3).map((lead, i) => (
                  <div key={i} className="ld-lead-item">
                    <div className="ld-lead-item__avatar">{lead.name?.charAt(0) || '?'}</div>
                    <div className="ld-lead-item__info">
                      <div className="ld-lead-item__name">{lead.name}</div>
                      <div className="ld-lead-item__subject">{lead.subject} · {lead.phone}</div>
                    </div>
                    <div className="ld-lead-item__time">{new Date(lead.created_at).toLocaleDateString('en-PK')}</div>
                    <a href={`https://wa.me/92${lead.phone?.replace(/^0/, '')}`} target="_blank" rel="noopener noreferrer" className="ld-lead-item__wa"><MessageCircle size={16} aria-hidden="true" /></a>
                  </div>
                ))}
                {leads.length === 0 && <p className="ld-empty">{approved ? 'No leads yet. Keep your profile complete to attract clients.' : 'Client inquiries appear here once the firm approves your profile.'}</p>}
              </div>
            </div>
          )}

          {/* PROFILE */}
          {activeTab === 'profile' && editProfile && (
            <div className="ld-profile">
              <div className="ld-section">
                <h3 className="ld-section__title">Verified Details</h3>
                <p className="ld-section__note">These were checked by the firm when your profile was reviewed. To change them, contact the firm.</p>
                <div className="ld-form-grid">
                  {[['Full Name', profile?.full_name], ['CNIC', profile?.cnic], ['Bar Council', profile?.bar_council], ['Bar Reg. Number', profile?.bar_number], ['Email', profile?.email || user?.email], ['Law Degree', [profile?.law_degree, profile?.university].filter(Boolean).join(', ')]].map(([label, value]) => (
                    <div key={label} className="ld-form__group">
                      <label>{label}</label>
                      <input value={value || 'Not provided'} readOnly aria-readonly="true" className="ld-input--readonly" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="ld-section">
                <h3 className="ld-section__title">Contact Details</h3>
                <div className="ld-form-grid">
                  <div className="ld-form__group">
                    <label htmlFor="ld-phone">Phone *</label>
                    <input type="tel" placeholder="0300-1234567" {...edit('phone')} />
                    {fieldErr('phone')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-whatsapp">WhatsApp</label>
                    <input type="tel" placeholder="e.g. 0321-7654321" {...edit('whatsapp')} />
                    {fieldErr('whatsapp')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-city">City *</label>
                    <select {...edit('city')}>
                      {!CITIES.includes(editProfile.city) && editProfile.city && <option>{editProfile.city}</option>}
                      {CITIES.map(c => <option key={c}>{c}</option>)}
                    </select>
                    {fieldErr('city')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-address">Office Address</label>
                    <input placeholder="Room 5, District Courts, Lahore" {...edit('address')} />
                    {fieldErr('address')}
                  </div>
                </div>
              </div>

              <div className="ld-section">
                <h3 className="ld-section__title">Professional Details</h3>
                <div className="ld-form-grid">
                  <div className="ld-form__group">
                    <label htmlFor="ld-experience_years">Experience (Years) *</label>
                    <input type="number" min="0" max="60" inputMode="numeric" {...edit('experience_years')} />
                    {fieldErr('experience_years')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-fee_range">Consultation Fee Range</label>
                    <input placeholder="e.g. Rs. 2,000 - 5,000 per session" {...edit('fee_range')} />
                    {fieldErr('fee_range')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-current_firm">Current Law Firm / Chamber</label>
                    <input placeholder="e.g. RAI & Associates" {...edit('current_firm')} />
                    {fieldErr('current_firm')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-designation">Designation</label>
                    <input placeholder="e.g. Senior Advocate" {...edit('designation')} />
                    {fieldErr('designation')}
                  </div>
                  <div className="ld-form__group ld-form__group--full" data-field="practice_areas">
                    <label id="ld-practice_areas-label">Practice Areas *</label>
                    <div className="la-checkboxes" role="group" aria-labelledby="ld-practice_areas-label">
                      {PRACTICE_AREAS.map(a => (
                        <label key={a} className={`la-checkbox ${areas.includes(a) ? 'checked' : ''}`}>
                          <input type="checkbox" checked={areas.includes(a)} onChange={() => setAreas(areas.includes(a) ? areas.filter(x => x !== a) : [...areas, a])} />
                          {a}
                        </label>
                      ))}
                    </div>
                    {fieldErr('practice_areas')}
                  </div>
                  <div className="ld-form__group ld-form__group--full">
                    <label htmlFor="ld-bio">Professional Bio *</label>
                    <textarea rows={5} placeholder="Describe your expertise and experience..." {...edit('bio')} />
                    {fieldErr('bio')}
                  </div>
                </div>
              </div>

              <div className="ld-section">
                <h3 className="ld-section__title">Online Presence</h3>
                <div className="ld-form-grid">
                  <div className="ld-form__group">
                    <label htmlFor="ld-linkedin">LinkedIn URL</label>
                    <input placeholder="https://linkedin.com/in/yourname" {...edit('linkedin')} />
                    {fieldErr('linkedin')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-website">Website URL</label>
                    <input placeholder="https://yourwebsite.com" {...edit('website')} />
                    {fieldErr('website')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-profile_photo_url">Profile Photo URL</label>
                    <input placeholder="https://..." {...edit('profile_photo_url')} />
                    {fieldErr('profile_photo_url')}
                  </div>
                  <div className="ld-form__group">
                    <label htmlFor="ld-available_for_consultation">Availability</label>
                    <select {...edit('available_for_consultation')}>
                      <option value="Yes">Available for consultation</option>
                      <option value="No">Not available</option>
                    </select>
                  </div>
                </div>
              </div>

              {saveMsg && <div className={saveMsg.ok ? 'ld-save-msg' : 'ld-save-msg ld-save-msg--error'} role="status">{saveMsg.text}</div>}
              <Button variant="primary" icon={<Save />} onClick={handleSaveProfile} disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>
          )}

          {/* CLIENT LEADS */}
          {activeTab === 'leads' && (
            <div>
              <div className="ld-section">
                <h3 className="ld-section__title">Client Inquiries ({leads.length})</h3>
                {leads.length === 0 ? (
                  <div className="ld-empty-state">
                    <div><Inbox size={40} aria-hidden="true" /></div>
                    {approved ? <>
                      <p>No client inquiries yet.</p>
                      <p>Keep your profile complete to start receiving leads.</p>
                    </> : <>
                      <p>Client inquiries appear here once the firm approves your profile.</p>
                      <p>Your profile status: {statusLabel}.</p>
                    </>}
                  </div>
                ) : (
                  <div className="ld-leads-list">
                    {leads.map((lead, i) => (
                      <div key={i} className="ld-lead-card">
                        <div className="ld-lead-card__header">
                          <div className="ld-lead-card__avatar">{lead.name?.charAt(0) || '?'}</div>
                          <div>
                            <div className="ld-lead-card__name">{lead.name}</div>
                            <div className="ld-lead-card__date">{new Date(lead.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                          </div>
                          <span className="ld-lead-card__service">{lead.subject}</span>
                        </div>
                        <p className="ld-lead-card__msg">{lead.message}</p>
                        <div className="ld-lead-card__actions">
                          <Button variant="outline" icon={<Phone />} href={`tel:${lead.phone}`}>{lead.phone}</Button>
                          {lead.phone && <Button variant="whatsapp" icon={<WhatsAppIcon />} href={`https://wa.me/92${lead.phone?.replace(/^0/, '')}`} target="_blank">WhatsApp</Button>}
                          {lead.email && <Button variant="outline" icon={<Mail />} href={`mailto:${lead.email}`}>Email</Button>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* APPOINTMENTS */}
          {activeTab === 'appointments' && (
            <div className="ld-section">
              <h3 className="ld-section__title">Appointment Calendar</h3>
              <div className="ld-coming-soon">
                <div><Calendar size={40} aria-hidden="true" /></div>
                <h4>Appointment System Coming Soon</h4>
                <p>Online booking, hearing reminders, and calendar management will be available in the next update.</p>
                <p>For now, clients can contact you via WhatsApp or phone directly.</p>
                <Button variant="primary" icon={<MessageCircle />} href="https://wa.me/923394249807" target="_blank">Contact Admin</Button>
              </div>
            </div>
          )}

          {/* BLOG */}
          {activeTab === 'blog' && (
            <div className="ld-section">
              <h3 className="ld-section__title">My Articles</h3>
              <div className="ld-coming-soon">
                <div><Pencil size={40} aria-hidden="true" /></div>
                <h4>Article Publishing Panel</h4>
                <p>Write and publish legal articles to establish your expertise. Coming soon.</p>
                <p>Contact admin to publish articles under your name.</p>
                <Button variant="primary" icon={<Phone />} href="tel:+923044840937">Contact Admin</Button>
              </div>
            </div>
          )}

          {/* MEMBERSHIP */}
          {activeTab === 'membership' && (
            <div>
              <div className="ld-section">
                <h3 className="ld-section__title">Membership Plans</h3>
                <div className="ld-plans">
                  <div className="ld-plan">
                    <div className="ld-plan__badge">Free</div>
                    <h4>Basic</h4>
                    <div className="ld-plan__price">Rs. 0<span>/month</span></div>
                    <ul>
                      <li><CircleCheck size={16} aria-hidden="true" /> Profile listing</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> 5 client leads/month</li>
                      <li><CircleX size={16} aria-hidden="true" /> Featured listing</li>
                      <li><CircleX size={16} aria-hidden="true" /> Priority leads</li>
                      <li><CircleX size={16} aria-hidden="true" /> Verified badge</li>
                    </ul>
                    <Button variant="outline" disabled>Current Plan</Button>
                  </div>
                  <div className="ld-plan ld-plan--featured">
                    <div className="ld-plan__badge ld-plan__badge--gold"><Star size={16} aria-hidden="true" /> Popular</div>
                    <h4>Professional</h4>
                    <div className="ld-plan__price">Rs. 2,000<span>/month</span></div>
                    <ul>
                      <li><CircleCheck size={16} aria-hidden="true" /> Featured profile listing</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Unlimited client leads</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Verified badge</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Priority in search results</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Article publishing</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> WhatsApp quick connect</li>
                    </ul>
                    <Button variant="primary" href="https://wa.me/923394249807?text=I want to upgrade to Professional plan" target="_blank">Upgrade Now</Button>
                  </div>
                  <div className="ld-plan">
                    <div className="ld-plan__badge ld-plan__badge--green">Elite</div>
                    <h4>Senior Partner</h4>
                    <div className="ld-plan__price">Rs. 5,000<span>/month</span></div>
                    <ul>
                      <li><CircleCheck size={16} aria-hidden="true" /> Everything in Professional</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Homepage feature slot</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Dedicated profile page</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> SEO optimized profile</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Monthly analytics report</li>
                      <li><CircleCheck size={16} aria-hidden="true" /> Direct admin support</li>
                    </ul>
                    <Button variant="outline" href="https://wa.me/923394249807?text=I want Senior Partner plan" target="_blank">Contact Us</Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VERIFICATION */}
          {activeTab === 'verification' && (
            <div className="ld-section">
              <h3 className="ld-section__title">Professional Verification</h3>
              <div className="ld-verify-steps">
                <div className={`ld-verify-step ${profile?.bar_number ? 'done' : ''}`}>
                  <div className="ld-verify-step__num">{profile?.bar_number ? '' : '1'}</div>
                  <div>
                    <div className="ld-verify-step__title">Bar Registration Number</div>
                    <div className="ld-verify-step__sub">{profile?.bar_number || 'Not provided — update in Profile'}</div>
                  </div>
                </div>
                <div className={`ld-verify-step ${profile?.cnic ? 'done' : ''}`}>
                  <div className="ld-verify-step__num">{profile?.cnic ? '' : '2'}</div>
                  <div>
                    <div className="ld-verify-step__title">CNIC Verification</div>
                    <div className="ld-verify-step__sub">{profile?.cnic ? `CNIC: ${profile.cnic}` : 'Not provided'}</div>
                  </div>
                </div>
                <div className={`ld-verify-step ${approved ? 'done' : ''}`}>
                  <div className="ld-verify-step__num">{approved ? '' : '3'}</div>
                  <div>
                    <div className="ld-verify-step__title">Admin Approval</div>
                    <div className="ld-verify-step__sub">
                      {approved ? 'Approved' : 'Pending review by admin'}
                    </div>
                  </div>
                </div>
                <div className={`ld-verify-step ${approved ? 'done' : ''}`}>
                  <div className="ld-verify-step__num">{approved ? '' : '4'}</div>
                  <div>
                    <div className="ld-verify-step__title">Verified Badge on Profile</div>
                    <div className="ld-verify-step__sub">Visible to all clients on your profile</div>
                  </div>
                </div>
              </div>
              {!approved && (
                <div className="ld-verify-action">
                  <p>To complete verification, send your Bar License document to:</p>
                  <Button variant="primary" icon={<MessageCircle />} href="https://wa.me/923394249807?text=I want to submit documents for lawyer verification" target="_blank">Send Documents via WhatsApp</Button>
                  <Button variant="outline" icon={<Mail />} href={`https://mail.google.com/mail/?view=cm&fs=1&to=${VERIFY_EMAIL}&su=${encodeURIComponent('Lawyer Verification Documents')}&body=${encodeURIComponent(`Name: ${profile?.full_name || ''}\nBar number: ${profile?.bar_number || ''}\n\nPlease find my Bar License attached.`)}`} target="_blank">Send via Gmail</Button>
                  <p className="ld-verify-alt">Using another email app? Send it to <b>{VERIFY_EMAIL}</b>{' '}
                    <button type="button" className="ld-copy" onClick={() => { navigator.clipboard?.writeText(VERIFY_EMAIL).then(() => setCopied(true), () => {}); setTimeout(() => setCopied(false), 2000) }}>{copied ? 'Copied' : 'Copy address'}</button>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <div className="ld-section">
              <h3 className="ld-section__title">Settings</h3>
              {settingsMsg && <div className="ld-save-msg" role="status">{settingsMsg}</div>}
              <div className="ld-settings">
                <div className="ld-settings__item">
                  <div>
                    <div className="ld-settings__label">Dark Mode</div>
                    <div className="ld-settings__sub">Switch between light and dark theme</div>
                  </div>
                  <button className={`ld-toggle ${darkMode ? 'on' : ''}`} onClick={() => setDarkMode(!darkMode)}>
                    <span />
                  </button>
                </div>
                <div className="ld-settings__item">
                  <div>
                    <div className="ld-settings__label">Availability Status</div>
                    <div className="ld-settings__sub">Show clients if you are available for consultation</div>
                  </div>
                  <button className={`ld-toggle ${availability === 'Yes' ? 'on' : ''}`} onClick={toggleAvailability}>
                    <span />
                  </button>
                </div>
                <div className="ld-settings__item">
                  <div>
                    <div className="ld-settings__label">Account Email</div>
                    <div className="ld-settings__sub">{user?.email}</div>
                  </div>
                </div>
                <div className="ld-settings__item">
                  <div>
                    <div className="ld-settings__label">Change Password</div>
                    <div className="ld-settings__sub">Update your login password</div>
                  </div>
                  <Button variant="outline" onClick={async () => {
                    const { error } = await supabase.auth.resetPasswordForEmail(user?.email || '', { redirectTo: `${window.location.origin}/admin` })
                    setSettingsMsg(error ? error.message : `A password reset link was sent to ${user?.email}.`)
                  }}>Reset Password</Button>
                </div>
                <div className="ld-settings__item">
                  <div>
                    <div className="ld-settings__label">Support</div>
                    <div className="ld-settings__sub">Contact admin for help</div>
                  </div>
                  <Button variant="primary" icon={<MessageCircle />} href="https://wa.me/923394249807" target="_blank">WhatsApp</Button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
