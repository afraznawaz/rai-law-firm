import { apiUrl } from './lib/api'
import { useState, useEffect } from 'react'
import './App.css'
import ServiceDetail from './pages/ServiceDetail'
import Admin from './pages/Admin'
import BlogPost from './pages/BlogPost'
import AiChatbot from './components/AiChatbot'
import PrivacyPolicy from './pages/PrivacyPolicy'
import TermsOfService from './pages/TermsOfService'
import Disclaimer from './pages/Disclaimer'
import NewsEvents from './pages/NewsEvents'
import Certificates from './pages/Certificates'
import CertificatesPage from './pages/CertificatesPage'
import BlogArticles from './pages/BlogArticles'
import LawyerAuth from './pages/LawyerAuth'
import LawyerDashboard from './pages/LawyerDashboard'
import './styles/dashboard.css'
import './styles/ui-polish.css'
import LawyerList from './pages/LawyerList'
import CertificatesSection from './components/CertificatesSection'
import Button from './components/ui/Button'
import BackButton from './components/ui/BackButton'
import {
  Scale, Landmark, ClipboardList, Zap, Lock, Globe, FileText, Search, Building2, BarChart3, House, Users,
  ShieldCheck, PenLine, Copyright, Laptop, Leaf, ScrollText, MapPin, Phone, MessageCircle, Mail, Clock, Eye,
  ArrowRight, ChevronDown, Calendar, Award, GraduationCap, Briefcase, Download, Star, CircleCheck, Plus, Check, X, type LucideIcon,
} from 'lucide-react'

// Homepage sections, shown directly in the navbar (id = element id on the page)
const SECTION_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'services', label: 'Legal Services' },
  { id: 'team', label: 'Legal Team' },
  { id: 'why-us', label: 'Why Us' },
  { id: 'contact', label: 'Contact' },
]

// Separate pages, grouped in the "Explore" dropdown
type SubPageKey = 'all-services' | 'credentials' | 'blog' | 'reviews' | 'faq' | 'resources'
type PageKey = SubPageKey | 'news' | 'certificates' | 'articles' | 'directory' | 'lawyer-login' | 'lawyer-register'
const SUB_PAGES: Record<SubPageKey, { label: string; title: string; intro: string }> = {
  'all-services': { label: 'Practice Areas', title: 'Legal Services', intro: 'Twelve practice areas, from tax and corporate law to criminal defence and constitutional petitions.' },
  credentials: { label: 'Credentials', title: 'Memberships & Case Record', intro: 'Bar memberships, certifications and reported Lahore High Court judgments.' },
  blog: { label: 'Insights', title: 'Blog', intro: 'Articles on tax, FIA cases, corporate, family, cybercrime and revenue law.' },
  reviews: { label: 'Testimonials', title: 'Client Reviews', intro: 'What our clients across Pakistan say about working with us.' },
  faq: { label: 'Help', title: 'Frequently Asked Questions', intro: 'Answers on tax notices, FBR disputes, FIA cases, trademarks, bail and writ petitions.' },
  resources: { label: 'Resources', title: 'Official Legal Portals', intro: 'Quick access to FBR, SECP, NADRA, IPO, PLRA, the courts, FIA and other key portals.' },
}
const PAGE_GROUPS: { title: string; items: { key: PageKey; label: string; desc: string }[] }[] = [
  { title: 'Our Work', items: [
    { key: 'all-services', label: 'All Legal Services', desc: 'Every practice area in detail' },
    { key: 'credentials', label: 'Memberships & Case Record', desc: 'Bar memberships and reported judgments' },
    { key: 'reviews', label: 'Client Reviews', desc: 'Testimonials from our clients' },
    { key: 'certificates', label: 'Certificate Gallery', desc: 'Memberships and certifications' },
    { key: 'news', label: 'News & Events', desc: 'Firm updates and activities' },
  ] },
  { title: 'Knowledge', items: [
    { key: 'blog', label: 'Blog', desc: 'Short articles on current legal issues' },
    { key: 'articles', label: 'Legal Articles', desc: 'In-depth legal writing' },
    { key: 'faq', label: 'FAQ', desc: 'Common legal questions answered' },
  ] },
  { title: 'Resources', items: [
    { key: 'resources', label: 'Official Legal Portals', desc: 'FBR, SECP, courts and more' },
    { key: 'directory', label: 'Lawyer Directory', desc: 'Find a registered lawyer' },
  ] },
]

const CASE_LAWS = [
  {
    id: 1,
    title: 'STR No. 115558 of 2017',
    court: 'Lahore High Court, Lahore',
    parties: 'Commissioner Inland Revenue, RTO Gujranwala vs. M/s Nadeem Silk Factory',
    date: '09.09.2025',
    judges: 'Malik Javid Iqbal Wains & Abid Aziz Sheikh',
    outcome: 'Disposed of in favour of respondent-taxpayer',
    category: 'Tax Law — Sales Tax',
    image: '/certificates/certificate-1.jpg'
  },
  {
    id: 2,
    title: 'STR No. 112851 of 2017 — Judgment Page',
    court: 'Lahore High Court, Lahore',
    parties: 'Commissioner Inland Revenue, RTO Gujranwala vs. M/s Ashraf Silk Factory',
    date: '23.04.2019 (LHC 1245)',
    judges: 'Malik Javid Iqbal Wains & Abid Aziz Sheikh',
    outcome: 'Reference applications disposed of — Sales Tax Act 1990 interpreted in favour of taxpayer',
    category: 'Tax Law — Sales Tax Act 1990',
    image: '/certificates/certificate-2.jpg'
  },
  {
    id: 3,
    title: 'STR No. 112851 of 2017',
    court: 'Lahore High Court, Lahore',
    parties: 'Commissioner Inland Revenue, RTO Gujranwala vs. M/s Ashraf Silk Factory Race Course',
    date: '09.09.2025',
    judges: 'Malik Javid Iqbal Wains & Abid Aziz Sheikh',
    outcome: 'ATIR order held unsustainable — taxpayer rights upheld',
    category: 'Tax Law — Sales Tax Act 1990',
    image: '/certificates/certificate-3.jpg'
  }
]

const IMPORTANT_LINKS = [
  { name: 'FBR', full: 'Federal Board of Revenue', url: 'https://www.fbr.gov.pk', desc: 'Tax filing, NTN, ATL status', color: '#1a5276' },
  { name: 'SECP', full: 'Securities & Exchange Commission', url: 'https://www.secp.gov.pk', desc: 'Company registration & compliance', color: '#1e8449' },
  { name: 'PRA', full: 'Punjab Revenue Authority', url: 'https://pra.punjab.gov.pk', desc: 'Punjab sales tax portal', color: '#6e2fa0' },
  { name: 'SRB', full: 'Sindh Revenue Board', url: 'https://srb.gos.pk', desc: 'Sindh sales tax services', color: '#b7950b' },
  { name: 'KPRA', full: 'KP Revenue Authority', url: 'https://kpra.kp.gov.pk', desc: 'KPK sales tax portal', color: '#1a5276' },
  { name: 'BRA', full: 'Balochistan Revenue Authority', url: 'https://bra.gob.pk', desc: 'Balochistan revenue services', color: '#922b21' },
  { name: 'NADRA', full: 'National Database & Registration Authority', url: 'https://www.nadra.gov.pk', desc: 'CNIC, NICOP, Pakistan Origin Card', color: '#1e8449' },
  { name: 'IPO', full: 'Intellectual Property Organization', url: 'https://ipo.gov.pk', desc: 'Trademark & patent registration', color: '#6e2fa0' },
  { name: 'PLRA', full: 'Punjab Land Records Authority', url: 'https://www.plra.punjab.gov.pk', desc: 'Land records & fard verification', color: '#b7950b' },
  { name: 'LHC', full: 'Lahore High Court', url: 'https://lhc.gov.pk', desc: 'Case status & cause lists', color: '#922b21' },
  { name: 'SCP', full: 'Supreme Court of Pakistan', url: 'https://www.supremecourt.gov.pk', desc: 'Apex court case information', color: '#1a5276' },
  { name: 'FIA', full: 'Federal Investigation Agency', url: 'https://www.fia.gov.pk', desc: 'Cybercrime & FIA matters', color: '#1e8449' },
]

const FAQS = [
  { q: 'Do you work with individuals and corporations?', a: 'Yes. We advise individuals, AOPs, SMEs, and large corporate groups across Pakistan. From salaried persons to multinational companies, we tailor our services to your specific needs.' },
  { q: 'Can you represent us for FBR notices and appeals?', a: 'Absolutely. We prepare detailed replies, represent clients during audits, and handle appeals before Commissioner Inland Revenue, ATIR, High Court, and Supreme Court.' },
  { q: 'How quickly can you review a tax notice?', a: 'Initial notice review is usually completed within 24 to 48 hours, depending on document completeness and urgency. We prioritize time-sensitive matters.' },
  { q: 'Do you handle provincial sales tax matters?', a: 'Yes. We handle registration, filing, notices, and compliance support for PRA (Punjab), SRB (Sindh), KPRA (KPK), and BRA (Balochistan) matters.' },
  { q: 'Can you help with ATL status restoration?', a: 'Yes. We review the reason for exclusion from the Active Taxpayers List, correct filing gaps, and process the required steps for ATL restoration with FBR.' },
  { q: 'Do you support company registration and SECP filings?', a: 'Yes. We provide end-to-end SECP support including incorporations, SMC formation, changes in directors/shareholding, statutory filings, and corporate governance documentation.' },
  { q: 'Can your team assist overseas Pakistanis?', a: 'Yes. We advise overseas Pakistanis on filing obligations, NICOP/POC matters, property-related tax concerns, inheritance issues, and legal representation in Pakistan.' },
  { q: 'What documents should I prepare before consultation?', a: 'Please share your NTN details, recent tax returns, any FBR/court notices, business profile, and relevant bank or withholding records. This helps us give you precise advice.' },
  { q: 'Do you handle cybercrime and FIA cases?', a: 'Yes. Rai Afraz specializes in FIA cybercrime defense under PECA 2016. We handle complaints, pre-arrest bail, trial defense, and appeals in cybercrime matters.' },
  { q: 'What are your consultation charges?', a: 'We offer a free initial consultation. Detailed advisory and representation fees are discussed transparently based on the nature and complexity of your matter.' },
]

const TRUST_REASONS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Scale, title: 'Specialized Tax Expertise', desc: 'Member of Lahore Tax Bar Association with deep expertise in FBR disputes, tax tribunals, and income tax litigation.' },
  { icon: Landmark, title: 'High Court Experience', desc: 'Extensive experience before Lahore High Court and Supreme Court of Pakistan on constitutional, tax, and civil matters.' },
  { icon: ClipboardList, title: 'Clear Documentation', desc: 'Every engagement is supported by clear documentation, transparent timelines, and a compliance-first mindset.' },
  { icon: Zap, title: '24-48 Hour Response', desc: 'We review notices and provide initial guidance within 24 to 48 hours — because time matters in legal matters.' },
  { icon: Lock, title: 'Strict Confidentiality', desc: 'All client information is handled with absolute confidentiality. Your legal matters stay between you and us.' },
  { icon: Globe, title: 'Nationwide Coverage', desc: 'We represent clients before federal and provincial forums across Pakistan — from Karachi to Peshawar.' },
]

const HOW_WE_WORK = [
  { num: '01', title: 'Discovery', desc: 'We map your current compliance position, filing history, notices, and legal risks through a detailed initial consultation.' },
  { num: '02', title: 'Strategy', desc: 'We build a tailored legal plan and a defensible documentation roadmap specific to your situation.' },
  { num: '03', title: 'Execution', desc: 'Our team handles submissions, court appearances, reconciliations, and all regulatory communications on your behalf.' },
  { num: '04', title: 'Ongoing Care', desc: 'Regular check-ins, compliance reminders, and proactive legal updates keep you protected and ahead of deadlines.' },
]

const SIGNATURE_SERVICES: { title: string; icon: LucideIcon; items: string[] }[] = [
  { title: 'Returns & Filings', icon: FileText, items: ['Annual income tax return filing', 'Wealth statement preparation', 'Statement of assets and liabilities', 'Withholding statements & reconciliations'] },
  { title: 'Audit & Notices', icon: Search, items: ['Notice reviews and replies', 'Audit representation & coordination', 'Demand and assessment management', 'Settlement and dispute resolution'] },
  { title: 'Corporate & SECP', icon: Building2, items: ['Company incorporation and filings', 'Change of directors & shareholding', 'Corporate tax health checks', 'Regulatory compliance reporting'] },
  { title: 'Provincial Sales Tax', icon: BarChart3, items: ['PRA, SRB, KPRA, BRA registrations', 'Monthly & quarterly sales tax filings', 'Withholding and exemptions guidance', 'Provincial audits and notices'] },
]

const SERVICES: { icon: LucideIcon; title: string; summary: string; desc: string }[] = [
  { icon: Scale, title: 'Tax Law', summary: 'Expert tax advisory & FBR litigation for individuals and businesses.', desc: 'Comprehensive tax advisory, planning, and litigation services for individuals and corporations. We navigate complex tax codes, respond to FBR notices, represent clients before tax tribunals, and ensure full legal compliance while minimizing your tax liability.' },
  { icon: Landmark, title: 'Civil Litigation', summary: 'Professional representation in civil disputes before all courts.', desc: 'Skilled representation in civil disputes, contract matters, property conflicts, money recovery, and commercial litigation before all courts of Pakistan including District Courts, High Court, and Supreme Court.' },
  { icon: Briefcase, title: 'Corporate Law', summary: 'Company formation, governance & regulatory compliance.', desc: 'Company formation, mergers & acquisitions, corporate governance, SECP compliance, shareholder agreements, joint ventures, and regulatory compliance for businesses of all sizes from startups to large corporations.' },
  { icon: House, title: 'Property & Real Estate', summary: 'Title verification, mutations & property dispute resolution.', desc: 'Property transactions, title verification, mutation assistance, lease agreements, land acquisition, housing society disputes, and real estate litigation across Punjab and all of Pakistan.' },
  { icon: Users, title: 'Family Law', summary: 'Divorce, custody, inheritance & matrimonial matters handled sensitively.', desc: 'Sensitive and professional handling of divorce (talaq & khula), child custody, maintenance, inheritance distribution, guardianship, and all matrimonial property matters before Family Courts.' },
  { icon: ShieldCheck, title: 'Criminal Defense', summary: 'Strong defense in criminal cases from FIR to acquittal.', desc: 'Vigorous criminal defense from FIR registration to acquittal — including pre-arrest bail, post-arrest bail, trial representation, and appeals before Sessions Court, High Court, and Supreme Court.' },
  { icon: PenLine, title: 'Contract Drafting', summary: 'Precise drafting & review of all commercial agreements.', desc: 'Precise drafting, review, and negotiation of commercial contracts, MOUs, NDAs, employment agreements, lease deeds, sale agreements, and all forms of legal documents.' },
  { icon: ScrollText, title: 'Constitutional Law', summary: 'Writ petitions & fundamental rights enforcement in High Court.', desc: 'High Court and Supreme Court writ petitions, constitutional challenges, habeas corpus, fundamental rights enforcement, quo warranto, mandamus, and all constitutional law matters.' },
  { icon: Copyright, title: 'Intellectual Property', summary: 'Trademark, copyright & IPO registration services.', desc: 'Complete trademark registration through IPO Pakistan, copyright protection, patent advisory, trade secret protection, IP infringement litigation, and brand protection strategies.' },
  { icon: Laptop, title: 'Cybercrime & FIA', summary: 'PECA defense & FIA cybercrime case representation.', desc: 'Specialized defense in FIA cybercrime cases under PECA 2016 — including online harassment, defamation, electronic fraud, unauthorized access, and social media related offenses.' },
  { icon: Leaf, title: 'Environmental Law', summary: 'EPA complaints, EIA compliance & environmental rights.', desc: 'Environmental compliance advisory, EPA complaint filing, Environmental Impact Assessment (EIA) guidance, pollution disputes, and constitutional petitions for environmental rights enforcement.' },
  { icon: FileText, title: 'Revenue Law', summary: 'Land records, mutations & property revenue disputes.', desc: 'Land record disputes, fraudulent mutation challenges, fard verification, pre-emption rights, revenue court representation, and complete Punjab Land Records Authority (PLRA) matters.' }
]

const STATS = [
  { value: '30+', label: 'Years of Excellence' },
  { value: 'Hundreds of', label: 'Cases Won' },
  { value: '98%', label: 'Client Satisfaction' },
  { value: '2', label: 'Dedicated Experts' }
]

interface Post {
  id: number; title: string; slug: string; category: string
  excerpt: string; author: string; published: boolean; created_at: string
  image_url?: string; views?: number
}

export default function App() {
  const path = window.location.pathname
  if (path === '/admin') return <Admin />
  if (path === '/privacy-policy') return <PrivacyPolicy />
  if (path === '/terms-of-service') return <TermsOfService />
  if (path === '/disclaimer') return <Disclaimer />

  const [showNews, setShowNews] = useState(false)
  const [showCerts, setShowCerts] = useState(false)
  const [showBlogArticles, setShowBlogArticles] = useState(false)
  const [showLawyerLogin, setShowLawyerLogin] = useState(false)
  const [showLawyerRegister, setShowLawyerRegister] = useState(false)
  const [showLawyerList, setShowLawyerList] = useState(false)
  const [lawyerUser, setLawyerUser] = useState<any>(null)
  const [activeSection, setActiveSection] = useState('home')
  const [subPage, setSubPage] = useState<SubPageKey | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', subject: '', message: '' })
  const [submitted, setSubmitted] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [posts, setPosts] = useState<Post[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [openPost, setOpenPost] = useState<string | null>(null)
  const [openCerts, setOpenCerts] = useState(false)
  const [openNews, setOpenNews] = useState(false)
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [showInstallBtn, setShowInstallBtn] = useState(false)
  const [showInstallModal, setShowInstallModal] = useState(false)
  const [installModalType, setInstallModalType] = useState<'ios'|'android'|'fallback'>('fallback')

  useEffect(() => {
    const handler = (e: any) => { e.preventDefault(); setDeferredPrompt(e); setShowInstallBtn(true) }
    window.addEventListener('beforeinstallprompt', handler as any)
    window.addEventListener('appinstalled', () => setShowInstallBtn(false))
    if (!(window.navigator as any).standalone && /iPhone|iPad|iPod/i.test(navigator.userAgent)) setShowInstallBtn(true)
    return () => window.removeEventListener('beforeinstallprompt', handler as any)
  }, [])

  const handleInstallClick = async () => {
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    const isAndroid = /Android/i.test(navigator.userAgent)
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') setShowInstallBtn(false)
      setDeferredPrompt(null)
    } else if (isIOS) {
      setInstallModalType('ios'); setShowInstallModal(true)
    } else if (isAndroid) {
      setInstallModalType('android'); setShowInstallModal(true)
    } else {
      setInstallModalType('fallback'); setShowInstallModal(true)
    }
  }

  const openBlogPost = (slug: string) => {
    window.history.pushState({}, '', `/blog/${slug}`)
    setOpenPost(slug)
    window.scrollTo(0, 0)
  }
  const closeBlogPost = () => {
    window.history.pushState({}, '', '/')
    setOpenPost(null)
    setSubPage('blog')
  }

  const [blogFilter, setBlogFilter] = useState('All')
  const [reviews, setReviews] = useState<any[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [activeReview, setActiveReview] = useState(0)
  const [googleReviews, setGoogleReviews] = useState<any[]>([])
  const [googleLoading, setGoogleLoading] = useState(true)
  const [reviewTab, setReviewTab] = useState<'google' | 'clients'>('google')
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [openService, setOpenService] = useState<number | null>(null)
  const [activeServicePage, setActiveServicePage] = useState<string | null>(null)

  useEffect(() => {
    fetch(apiUrl('/api/blog')).then(r => r.json()).then(d => { setPosts(Array.isArray(d) ? d : []); setPostsLoading(false) }).catch(() => setPostsLoading(false))
    fetch(apiUrl('/api/reviews')).then(r => r.json()).then(d => { setReviews(Array.isArray(d) ? d : []); setReviewsLoading(false) }).catch(() => setReviewsLoading(false))
    fetch(apiUrl('/api/google-reviews')).then(r => r.json()).then(d => { setGoogleReviews(Array.isArray(d.reviews) ? d.reviews : []); setGoogleLoading(false) }).catch(() => setGoogleLoading(false))
  }, [])

  useEffect(() => {
    if (reviews.length === 0) return
    const timer = setInterval(() => setActiveReview(p => (p + 1) % reviews.length), 4000)
    return () => clearInterval(timer)
  }, [reviews])

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 60)
      for (const { id } of SECTION_LINKS) {
        const el = document.getElementById(id)
        if (el) {
          const rect = el.getBoundingClientRect()
          if (rect.top <= 100 && rect.bottom >= 100) { setActiveSection(id); break }
        }
      }
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // close whichever separate page is open
  const closeAllPages = () => {
    setShowNews(false); setOpenNews(false); setShowCerts(false); setOpenCerts(false)
    setShowBlogArticles(false); setShowLawyerList(false); setShowLawyerLogin(false); setShowLawyerRegister(false)
    setActiveServicePage(null); setOpenPost(null); setSubPage(null)
  }
  const openPage = (key: PageKey) => {
    setMenuOpen(false)
    closeAllPages()
    // release focus so the hover menu (kept open by :focus-within) closes
    ;(document.activeElement as HTMLElement | null)?.blur()
    if (key in SUB_PAGES) { setSubPage(key as SubPageKey); window.scrollTo({ top: 0 }); return }
    if (key === 'news') setOpenNews(true)
    if (key === 'certificates') setOpenCerts(true)
    if (key === 'articles') setShowBlogArticles(true)
    if (key === 'directory') setShowLawyerList(true)
    if (key === 'lawyer-login') setShowLawyerLogin(true)
    if (key === 'lawyer-register') setShowLawyerRegister(true)
    window.scrollTo({ top: 0 })
  }

  const scrollTo = (id: string) => {
    setMenuOpen(false)
    closeAllPages()
    // wait for the homepage to render (when leaving a separate page) before scrolling
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch(apiUrl('/api/contact'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })
      if (!res.ok) throw new Error('Failed')
      setSubmitted(true)
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' })
      setTimeout(() => setSubmitted(false), 5000)
    } catch (err) {
      alert('Message send karne mein masla hua. Please call karein: 0304-4840937')
    }
  }

  const categories = ['All', ...Array.from(new Set(posts.map(p => p.category)))]
  const filteredPosts = blogFilter === 'All' ? posts : posts.filter(p => p.category === blogFilter)

  const siteNav = (
    <>
        {/* NAVBAR */}
        <nav className={`ra-nav ${scrolled ? 'ra-nav--scrolled' : ''}`}>
          <div className="ra-nav__inner">
            {/* LEFT — Est. badge */}
            <div className="ra-nav__left">
              <div className="ra-nav__logo" onClick={() => scrollTo('home')}>
                <img src="/uploads/upload_1.PNG" alt="RAI & Associates" className="ra-nav__logo-img" />
                <div className="ra-nav__logo-text">
                  <span className="ra-nav__logo-name">RAI & ASSOCIATES</span>
                  <span className="ra-nav__logo-sub">Law Firm — Est. 1993</span>
                </div>
              </div>
            </div>
            {/* CENTER — section links + pages dropdown */}
            <div className="ra-nav__center">
              <div className="ra-nav__links">
                {SECTION_LINKS.map(link => (
                  <button key={link.id}
                    className={`ra-nav__link ${!subPage && activeSection === link.id ? 'ra-nav__link--active' : ''}`}
                    onClick={() => scrollTo(link.id)}>{link.label}</button>
                ))}
                <div className="ra-nav__dropdown">
                  <button className="ra-nav__link ra-nav__dropdown-toggle" aria-haspopup="true">
                    Explore <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  <div className="ra-nav__dropdown-menu" role="menu">
                    {PAGE_GROUPS.map(group => (
                      <div key={group.title} className="ra-nav__dropdown-group">
                        <div className="ra-nav__dropdown-title">{group.title}</div>
                        {group.items.map(item => (
                          <button key={item.key} role="menuitem" className="ra-nav__dropdown-item" onClick={() => openPage(item.key)}>
                            <span className="ra-nav__dropdown-label">{item.label}</span>
                            <span className="ra-nav__dropdown-desc">{item.desc}</span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            {/* RIGHT — mobile menu toggle */}
            <div className="ra-nav__right">
              <Button variant="outline-light" className="ra-nav__action" onClick={() => openPage('lawyer-login')}>Login</Button>
              <Button variant="primary" className="ra-nav__action" onClick={() => openPage('lawyer-register')}>Register</Button>
              <button className={`ra-nav__burger ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu">
                <span /><span /><span />
              </button>
            </div>
          </div>
          {menuOpen && (
            <>
              <div className="ra-nav__backdrop" onClick={() => setMenuOpen(false)} />
              <div className="ra-nav__mobile">
                <div className="ra-nav__mobile-logo">
                  <img src="/uploads/upload_1.PNG" alt="RAI" className="ra-nav__mobile-logo-img" />
                  <span>RAI & Associates</span>
                </div>
                {SECTION_LINKS.map(link => (
                  <button key={link.id} className="ra-nav__mobile-link" onClick={() => scrollTo(link.id)}>{link.label}</button>
                ))}
                {PAGE_GROUPS.map(group => (
                  <div key={group.title} className="ra-nav__mobile-group">
                    <div className="ra-nav__mobile-group-title">{group.title}</div>
                    {group.items.map(item => (
                      <button key={item.key} className="ra-nav__mobile-link" onClick={() => openPage(item.key)}>{item.label}</button>
                    ))}
                  </div>
                ))}
                <div className="ra-nav__mobile-actions">
                  <Button variant="outline-light" fullWidth onClick={() => openPage('lawyer-login')}>Login</Button>
                  <Button variant="primary" fullWidth onClick={() => openPage('lawyer-register')}>Register</Button>
                  <Button variant="whatsapp" fullWidth icon={<MessageCircle />} href="https://wa.me/923394249807" target="_blank">WhatsApp Us</Button>
                </div>
              </div>
            </>
          )}
        </nav>
    </>
  )

  // Every separate page shares the site navbar and the same Back button position
  if (showNews || openNews) return (
    <div className="ra-page-shell">
      {siteNav}
      <NewsEvents onBack={() => { setShowNews(false); setOpenNews(false) }} />
    </div>
  )

  if (showCerts) return (
    <div className="ra-page-shell">
      {siteNav}
      <CertificatesPage onBack={() => setShowCerts(false)} />
    </div>
  )

  if (openCerts) return (
    <div className="ra-page-shell">
      {siteNav}
      <Certificates onBack={() => setOpenCerts(false)} />
    </div>
  )

  if (showBlogArticles) return (
    <div className="ra-page-shell">
      {siteNav}
      <BlogArticles onBack={() => setShowBlogArticles(false)} />
    </div>
  )

  if (showLawyerList) return (
    <div className="ra-page-shell">
      {siteNav}
      <LawyerList onBack={() => setShowLawyerList(false)} onRegister={() => { setShowLawyerList(false); setShowLawyerRegister(true) }} />
    </div>
  )

  if (showLawyerLogin || showLawyerRegister) return (
    <div className="ra-page-shell">
      {siteNav}
      <LawyerAuth
        mode={showLawyerLogin ? 'login' : 'register'}
        onBack={() => { setShowLawyerLogin(false); setShowLawyerRegister(false) }}
        onSuccess={(data) => { setLawyerUser(data); setShowLawyerLogin(false); setShowLawyerRegister(false) }}
      />
    </div>
  )

  if (lawyerUser) return (
    <LawyerDashboard onLogout={() => setLawyerUser(null)} />
  )

  if (openPost) return (
    <div className="ra-page-shell">
      {siteNav}
      <BlogPost slug={openPost} onBack={closeBlogPost} />
    </div>
  )

  return (
    <div className="ra-root">
      {siteNav}

      {!subPage && (<>
      {/* HERO */}
      <section id="home" className="ra-hero">
        <div className="ra-hero__overlay" />
        {/* 3D LEFT SIDE */}
        <div className="ra-hero__3d ra-hero__3d--left">
          <div className="ra-hero3d__scene">
            <div className="ra-hero3d__ring ra-hero3d__ring--outer" />
            <div className="ra-hero3d__ring ra-hero3d__ring--mid" />
            <div className="ra-hero3d__card">
              <div className="ra-hero3d__card-glow" />
              <img src="/uploads/upload_1.PNG" alt="RAI & Associates" className="ra-hero3d__logo" />
              <div className="ra-hero3d__firm">RAI & ASSOCIATES</div>
              <div className="ra-hero3d__est">Est. 1993</div>
              <div className="ra-hero3d__divider" />
              <div className="ra-hero3d__tagline">Committed to Justice</div>
            </div>
            {[...Array(8)].map((_, i) => <div key={i} className={`ra-hero3d__particle ra-hero3d__particle--${i+1}`} />)}
          </div>
        </div>
        <div className="ra-hero__content">
          <div className="ra-hero__badge">Established Since 1993</div>
          <h1 className="ra-hero__title"><span className="ra-hero__title-gold">RAI & ASSOCIATES</span><br />Law Firm</h1>
          <p className="ra-hero__tagline">Committed to Justice</p>
          <p className="ra-hero__desc">Three decades of legal practice in Tax, Corporate, Civil and Constitutional law, before every court in Pakistan.</p>
          <div className="ra-hero__actions">
            <Button variant="primary" onClick={() => scrollTo('contact')}>Book Consultation</Button>
            <Button variant="outline-light" onClick={() => scrollTo('services')}>Our Services</Button>
            <Button variant="outline-light" icon={<Download />} onClick={handleInstallClick}>Install App</Button>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="ra-stats">
        {STATS.map((s, i) => (
          <div key={i} className="ra-stats__item">
            <span className="ra-stats__value">{s.value}</span>
            <span className="ra-stats__label">{s.label}</span>
          </div>
        ))}
      </section>

      {/* ABOUT */}
      <section id="about" className="ra-section ra-about">
        <div className="ra-container">
          <div className="ra-about__grid">
            <div className="ra-about__img-col">
              <div className="ra-about__logo-wrap">
                <img src="/uploads/upload_1.PNG" alt="RAI & Associates" className="ra-about__logo" />
                <div className="ra-about__est">EST. 1993</div>
              </div>
            </div>
            <div className="ra-about__text-col">
              <div className="ra-section__label">About the Firm</div>
              <h2 className="ra-section__title"><span className="ra-brand-caps">RAI & ASSOCIATES</span></h2>
              <p className="ra-about__tagline">Legal solutions for the modern world</p>
              <div className="ra-divider" />
              <p className="ra-about__para">
                Founded in Lahore in 1993, we advise individuals and businesses on <strong>tax, corporate, civil,
                criminal, family and constitutional</strong> matters, from FBR proceedings and tax tribunals to the
                Lahore High Court and the Supreme Court of Pakistan.
              </p>
              <p className="ra-about__para">
                Our practice also covers <strong>cybercrime and FIA defence</strong> and <strong>intellectual property
                and trademark registration</strong>, combining three decades of courtroom experience with modern practice areas.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CORE SERVICE LINES */}
      <section id="services" className="ra-section ra-signature">
        <div className="ra-container">
          <div className="ra-section__header">
            <div className="ra-section__label">Practice Areas</div>
            <h2 className="ra-section__title">Core Service Lines</h2>
            <div className="ra-divider ra-divider--center" />
            <p className="ra-section__subtitle">Our principal tax and corporate practice, alongside a full range of litigation and advisory services</p>
          </div>
          <div className="ra-signature__grid">
            {SIGNATURE_SERVICES.map((s, i) => (
              <div key={i} className="ra-sig-card">
                <div className="ra-sig-card__header">
                  <span className="ra-sig-card__icon"><s.icon size={26} strokeWidth={1.6} /></span>
                  <h3 className="ra-sig-card__title">{s.title}</h3>
                  <span className="ra-sig-card__team">Dedicated team</span>
                </div>
                <ul className="ra-sig-card__list">
                  {s.items.map((item, j) => (
                    <li key={j}><span className="ra-sig-card__dot"><Check size={14} /></span>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="ra-section__cta">
            <Button variant="primary" iconRight={<ArrowRight />} onClick={() => openPage('all-services')}>View All Legal Services</Button>
          </div>
        </div>
      </section>

      {/* TEAM */}
      <section id="team" className="ra-section ra-experts">
        <div className="ra-container">
          <div className="ra-section__header">
            <div className="ra-section__label">Meet Our Experts</div>
            <h2 className="ra-section__title">Our Legal Team</h2>
            <div className="ra-divider ra-divider--center" />
            <p className="ra-section__subtitle">Experienced advocates committed to delivering justice since 1993</p>
          </div>

          {/* FOUNDER */}
          <div className="ra-expert-duo">
            <div className="ra-expert-solo ra-expert-solo--founder">
              <div className="ra-expert-solo__photo-wrap">
                <div className="ra-expert-solo__photo-bg">
                  <img src="/images/expert-bg.png" alt="Legal Background" className="ra-expert-solo__bg-img" loading="eager" decoding="async" />
                  <img src="/uploads/rai-haq-nawaz-final.jpeg" alt="Rai Haq Nawaz Kharal" className="ra-expert-solo__photo" loading="eager" decoding="async" />
                  <div className="ra-expert-solo__name-overlay">Rai Haq Nawaz</div>
                </div>
              </div>
              <div className="ra-expert-solo__info">
                <div className="ra-expert-solo__badge ra-expert-solo__badge--founder">Founder</div>
                <h2 className="ra-expert-solo__name">Rai Haq Nawaz Kharal</h2>
                <p className="ra-expert-solo__title-role">Advocate High Court</p>
                <p className="ra-expert-solo__bar">Punjab Bar Council — Practicing Since 1993</p>
                <div className="ra-expert-solo__tags">
                  <span>High Court Practice</span>
                  <span>Civil Litigation</span>
                  <span>Revenue Law</span>
                  <span>Property Disputes</span>
                  <span>Constitutional Law</span>
                </div>
                <div className="ra-expert-solo__reg"><span className="ra-icon-text"><Landmark size={16} /> Punjab Bar Council — 30+ Years Experience</span></div>
                <p className="ra-expert-solo__bio">
                  Rai Haq Nawaz Kharal is the Founder of RAI & Associates Law Firm, established in 1993. With over three decades of distinguished legal practice, he is a highly respected Advocate of the Lahore High Court. He began his legal career in 1993 and has since built an unparalleled reputation in civil litigation, revenue law, property disputes, and constitutional matters.
                </p>
                <p className="ra-expert-solo__bio">
                  His deep knowledge of Punjab's legal landscape and unwavering commitment to justice have made him one of Lahore's most trusted advocates. He has appeared before District Courts, the Lahore High Court, and the Supreme Court of Pakistan, successfully representing thousands of clients over his illustrious career. His expertise in land revenue matters, inheritance disputes, and property litigation is unmatched in the region.
                </p>
                <div className="ra-expert-solo__achievements">
                  <div className="ra-expert-solo__ach"><span><Calendar size={18} /></span><span>Practicing since <strong>1993</strong> — 30+ years</span></div>
                  <div className="ra-expert-solo__ach"><span><Landmark size={18} /></span><span>Lahore High Court — Enrolled Advocate</span></div>
                  <div className="ra-expert-solo__ach"><span><Scale size={18} /></span><span>Supreme Court of Pakistan — Appearances</span></div>
                  <div className="ra-expert-solo__ach"><span><Award size={18} /></span><span>1000s of clients successfully represented</span></div>
                </div>
                <div className="ra-expert-solo__actions">
                  <Button variant="primary" icon={<Phone />} href="tel:+923044840937">Call Now</Button>
                  <Button variant="whatsapp" icon={<MessageCircle />} href="https://wa.me/923394249807" target="_blank">WhatsApp</Button>
                </div>
              </div>
            </div>

            {/* CEO */}
            <div className="ra-expert-solo">
              <div className="ra-expert-solo__photo-wrap">
                <div className="ra-expert-solo__photo-bg">
                  <img src="/images/expert-bg.png" alt="Legal Background" className="ra-expert-solo__bg-img" loading="eager" decoding="async" />
                  <img src="/uploads/rai-afraz-final.jpeg" alt="Rai Afraz" className="ra-expert-solo__photo" loading="eager" decoding="async" />
                  <div className="ra-expert-solo__name-overlay">Rai Afraz</div>
                </div>
              </div>
              <div className="ra-expert-solo__info">
                <div className="ra-expert-solo__badge">CEO & Managing Partner</div>
                <h2 className="ra-expert-solo__name">Rai Afraz (Advocate)</h2>
                <p className="ra-expert-solo__title-role">CEO — RAI & Associates</p>
                <p className="ra-expert-solo__bar">Member, Lahore Tax Bar Association</p>
                <div className="ra-expert-solo__tags">
                  <span>Tax Law Litigation</span>
                  <span>FIA Cases</span>
                  <span>Corporate Law</span>
                  <span>Cybercrime Defense</span>
                  <span>IPO & Trademark</span>
                </div>
                <div className="ra-expert-solo__reg"><span className="ra-icon-text"><Landmark size={16} /> Punjab Bar Reg. No. 144840</span></div>
                <p className="ra-expert-solo__bio">
                  Rai Afraz is the CEO and Managing Partner of RAI & Associates Law Firm. Son of the Founder Rai Haq Nawaz Kharal, he carries forward the firm's legacy with modern legal expertise. Specialized in Tax Law Litigation and FIA Cases, he is a registered member of the Lahore Tax Bar Association.
                </p>
                <p className="ra-expert-solo__bio">
                  He has successfully represented hundreds of clients before FBR, tax tribunals, the Lahore High Court, and the Supreme Court of Pakistan. His expertise extends to cybercrime defense, FIA investigations, corporate law, intellectual property, and trademark registration. He holds a verified certificate from HarvardX in Contract Law and is committed to continuous legal education.
                </p>
                <div className="ra-expert-solo__achievements">
                  <div className="ra-expert-solo__ach"><span><Landmark size={18} /></span><span>Punjab Bar Reg. <strong>No. 144840</strong></span></div>
                  <div className="ra-expert-solo__ach"><span><Scale size={18} /></span><span>Lahore Tax Bar Association — Member</span></div>
                  <div className="ra-expert-solo__ach"><span><GraduationCap size={18} /></span><span>HarvardX — Contract Law Certificate</span></div>
                  <div className="ra-expert-solo__ach"><span><Briefcase size={18} /></span><span>Tax Tribunals, LHC & Supreme Court</span></div>
                </div>
                <div className="ra-expert-solo__actions">
                  <Button variant="whatsapp" icon={<MessageCircle />} href="https://wa.me/923394249807" target="_blank">WhatsApp</Button>
                  <Button variant="primary" icon={<Phone />} href="tel:+923044840937">Call Now</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHY US */}
      <section id="why-us" className="ra-section ra-trust">
        <div className="ra-container">
          <div className="ra-section__header">
            <div className="ra-section__label">Our Promise</div>
            <h2 className="ra-section__title">Why Clients Trust Us</h2>
            <div className="ra-divider ra-divider--center" />
            <p className="ra-section__subtitle">Our firm combines the precision of tax advisors with the rigour of litigation counsel</p>
          </div>
          <div className="ra-trust__grid">
            {TRUST_REASONS.map((t, i) => (
              <div key={i} className="ra-trust-card">
                <div className="ra-trust-card__icon"><t.icon size={30} strokeWidth={1.6} /></div>
                <h3 className="ra-trust-card__title">{t.title}</h3>
                <p className="ra-trust-card__desc">{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW WE WORK */}
      <section className="ra-section ra-howwork">
        <div className="ra-container">
          <div className="ra-section__header">
            <div className="ra-section__label">Our Process</div>
            <h2 className="ra-section__title">How We Work</h2>
            <div className="ra-divider ra-divider--center" />
            <p className="ra-section__subtitle">Four steps from first consultation to resolution</p>
          </div>
          <div className="ra-howwork__steps">
            {HOW_WE_WORK.map((s, i) => (
              <div key={i} className="ra-step">
                <div className="ra-step__num">{s.num}</div>
                <div className="ra-step__connector" />
                <div className="ra-step__content">
                  <h3 className="ra-step__title">{s.title}</h3>
                  <p className="ra-step__desc">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      </>)}

      {/* SEPARATE PAGES (opened from Explore) */}
      {subPage && (
        <header className="ra-subpage__hero">
          <BackButton onClick={() => scrollTo('home')} underNav />
          <div className="ra-container">
            <div className="ra-section__label">{SUB_PAGES[subPage].label}</div>
            <h1 className="ra-subpage__title">{SUB_PAGES[subPage].title}</h1>
            <p className="ra-subpage__intro">{SUB_PAGES[subPage].intro}</p>
          </div>
        </header>
      )}

      {subPage === 'all-services' && (
        <>
        {/* SERVICES */}
        <section className="ra-section ra-services">
          <div className="ra-container">
            <div className="ra-section__header">
              <div className="ra-section__label">What We Do</div>
              <h2 className="ra-section__title">Our Legal Services</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Comprehensive legal solutions tailored to protect your rights and interests</p>
            </div>
            <div className="ra-services__grid">
              {SERVICES.map((s, i) => {
                const serviceKeys = ['tax-law','civil-litigation','corporate-law','property-law','family-law','criminal-defense','contract-drafting','constitutional-law','intellectual-property','cybercrime-fia','environmental-law','revenue-law']
                return (
                <div key={i} className="ra-service-card" onClick={() => setOpenService(openService === i ? null : i)}>
                  <div className="ra-service-card__icon"><s.icon size={30} strokeWidth={1.6} /></div>
                  <h3 className="ra-service-card__title">{s.title}</h3>
                  <p className="ra-service-card__summary">{s.summary}</p>
                  {openService === i && (
                    <p className="ra-service-card__desc ra-service-card__desc--expanded">{s.desc}</p>
                  )}
                  <div className="ra-service-card__footer">
                    <Button variant="secondary" onClick={e => { e.stopPropagation(); setActiveServicePage(serviceKeys[i]) }}>View Details</Button>
                    <Button variant="outline" iconRight={<ArrowRight />} onClick={e => { e.stopPropagation(); scrollTo('contact') }}>Enquire</Button>
                  </div>
                </div>
                )
              })}
            </div>
          </div>
        </section>
        </>
      )}

      {subPage === 'credentials' && (
        <>
        {/* CREDENTIALS */}
        <section className="ra-section ra-certs">
          <div className="ra-container">
            <div className="ra-section__header">
              <div className="ra-section__label">Official Documents</div>
              <h2 className="ra-section__title">Certificates & Memberships</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Official bar memberships, registrations and professional certifications</p>
            </div>

            <CertificatesSection />
          </div>
        </section>
        {/* CASE LAWS */}
        <section className="ra-section ra-caselaws">
          <div className="ra-container">
            <div className="ra-section__header">
              <div className="ra-section__label">Court Orders & Judgments</div>
              <h2 className="ra-section__title">Case Laws</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Actual Lahore High Court orders where Rai Afraz Kharal appeared as Advocate</p>
            </div>
            <div className="ra-caselaws__grid">
              {CASE_LAWS.map(c => (
                <div key={c.id} className="ra-caselaw-card">
                  <div className="ra-caselaw-card__img-wrap" onClick={() => setLightbox(c.image)}>
                    <img src={c.image} alt={c.title} className="ra-caselaw-card__img" />
                    <div className="ra-caselaw-card__overlay">
                      <span className="ra-icon-text"><Search size={16} /> View Full Document</span>
                    </div>
                  </div>
                  <div className="ra-caselaw-card__body">
                    <div className="ra-caselaw-card__cat">{c.category}</div>
                    <h3 className="ra-caselaw-card__title">{c.title}</h3>
                    <div className="ra-caselaw-card__court ra-icon-text"><Landmark size={15} /> {c.court}</div>
                    <div className="ra-caselaw-card__parties ra-icon-text"><Users size={15} /> {c.parties}</div>
                    <div className="ra-caselaw-card__date ra-icon-text"><Calendar size={15} /> {c.date}</div>
                    <div className="ra-caselaw-card__judges ra-icon-text"><Scale size={15} /> {c.judges}</div>
                    <div className="ra-caselaw-card__outcome ra-icon-text"><CircleCheck size={15} /> {c.outcome}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
        </>
      )}

      {/* LIGHTBOX */}
      {lightbox && (
        <div className="ra-lightbox" onClick={() => setLightbox(null)}>
          <button type="button" className="ra-lightbox__close" aria-label="Close" onClick={() => setLightbox(null)}><X size={22} /></button>
          <img src={lightbox} alt="Document" className="ra-lightbox__img" onClick={e => e.stopPropagation()} />
        </div>
      )}

      {subPage === 'blog' && (
        <>
        {/* BLOG */}
        <section className="ra-section ra-blog">
          <div className="ra-container">
            <div className="ra-section__header">
              <div className="ra-section__label">Blogs</div>
              <h2 className="ra-section__title">Blogs</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Expert legal articles and updates from <strong>RAI & ASSOCIATES</strong></p>
            </div>
            <div className="ra-blog__filters">
              {categories.map(cat => (
                <button key={cat} className={`ra-blog__filter ${blogFilter === cat ? 'active' : ''}`} onClick={() => setBlogFilter(cat)}>{cat}</button>
              ))}
            </div>
            {postsLoading ? (
              <div className="ra-blog__loading">
                {[1,2,3].map(i => <div key={i} className="ra-blog__skeleton" />)}
              </div>
            ) : (
              <div className="ra-blog__grid">
                {filteredPosts.map(post => (
                  <div key={post.id} className="ra-blog-card" onClick={() => openBlogPost(post.slug)}>
                    {post.image_url && (
                      <div className="ra-blog-card__img-wrap">
                        <img src={post.image_url} alt={post.title} className="ra-blog-card__img" />
                        <span className="ra-blog-card__cat-badge">{post.category}</span>
                      </div>
                    )}
                    {!post.image_url && <div className="ra-blog-card__cat">{post.category}</div>}
                    <div className="ra-blog-card__body">
                      <h3 className="ra-blog-card__title">{post.title}</h3>
                      <p className="ra-blog-card__excerpt">{post.excerpt}</p>
                      <div className="ra-blog-card__footer">
                        <span className="ra-blog-card__author ra-icon-text"><PenLine size={14} /> {post.author}</span>
                        <span className="ra-blog-card__date">{new Date(post.created_at).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      </div>
                      <div className="ra-blog-card__bottom">
                        <span className="ra-blog-card__views ra-icon-text"><Eye size={14} /> {(post.views || 0).toLocaleString()} views</span>
                        <Button variant="secondary" iconRight={<ArrowRight />}>Read Article</Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!postsLoading && filteredPosts.length === 0 && (
              <div className="ra-blog__empty">No posts in this category yet.</div>
            )}
          </div>
        </section>
        </>
      )}

      {subPage === 'reviews' && (
        <>
        {/* REVIEWS */}
        <section className="ra-section ra-reviews">
          <div className="ra-container">

            {/* HEADER */}
            <div className="ra-section__header">
              <div className="ra-section__label">Client Testimonials</div>
              <h2 className="ra-section__title">What Our Clients Say</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Genuine reviews from verified clients across Pakistan</p>
            </div>

            {/* GOOGLE TRUST BANNER */}
            <div className="ra-rev__trust-banner">
              <div className="ra-rev__trust-left">
                <svg viewBox="0 0 24 24" width="36" height="36" className="ra-rev__g-logo"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                <div>
                  <div className="ra-rev__trust-score">5.0 <span className="ra-rev__trust-stars">{[0,1,2,3,4].map(n => <Star key={n} size={16} fill="currentColor" />)}</span></div>
                  <div className="ra-rev__trust-label">Verified on Google Business</div>
                </div>
              </div>
              <div className="ra-rev__trust-divider" />
              <div className="ra-rev__trust-mid">
                <span className="ra-rev__trust-badge ra-icon-text"><Check size={14} /> Verified Reviews</span>
                <span className="ra-rev__trust-badge ra-icon-text"><Check size={14} /> Real Pakistani Clients</span>
                <span className="ra-rev__trust-badge ra-icon-text"><Check size={14} /> All Services Covered</span>
              </div>
              <Button variant="outline-light" icon={<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>} href="https://share.google/I3PEGQ8uMA6DyWueH" target="_blank">View All on Google</Button>
            </div>

            {/* FEATURED SLIDER */}
            {reviewsLoading ? (
              <div className="ra-reviews__loading">{[1,2,3].map(i => <div key={i} className="ra-reviews__skeleton" />)}</div>
            ) : (
              <>
                <div className="ra-reviews__featured">
                  {reviews.map((r, i) => (
                    <div key={r.id} className={`ra-reviews__slide ${i === activeReview ? 'active' : ''}`}>
                      <div className="ra-rev__slide-gverified">
                        <svg viewBox="0 0 24 24" width="14" height="14"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                        Verified Client
                      </div>
                      <div className="ra-reviews__quote">"</div>
                      <p className="ra-reviews__text">{r.review}</p>
                      <div className="ra-reviews__stars">{[1,2,3,4,5].map(n => <Star key={n} size={18} fill={n <= r.rating ? 'currentColor' : 'none'} />)}</div>
                      <div className="ra-reviews__author">
                        <div className="ra-reviews__avatar">{r.name.charAt(0)}</div>
                        <div>
                          <div className="ra-reviews__name">{r.name}</div>
                          <div className="ra-reviews__meta ra-icon-text"><MapPin size={13} /> {r.city} · {r.service}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="ra-reviews__dots">
                    {reviews.map((_, i) => (
                      <button key={i} className={`ra-reviews__dot ${i === activeReview ? 'active' : ''}`} onClick={() => setActiveReview(i)} />
                    ))}
                  </div>
                </div>

                {/* REVIEWS GRID */}
                <div className="ra-reviews__grid">
                  {reviews.map((r) => (
                    <div key={r.id} className="ra-review-card">
                      <div className="ra-review-card__top">
                        <div className="ra-review-card__avatar">{r.name.charAt(0)}</div>
                        <div style={{flex:1}}>
                          <div className="ra-review-card__name">{r.name}</div>
                          <div className="ra-review-card__loc ra-icon-text"><MapPin size={13} /> {r.city}</div>
                        </div>
                        <div className="ra-review-card__stars">{Array.from({ length: r.rating }, (_, n) => <Star key={n} size={14} fill="currentColor" />)}</div>
                      </div>
                      <p className="ra-review-card__text">"{r.review}"</p>
                      <div className="ra-review-card__footer">
                        <span className="ra-review-card__service">{r.service}</span>
                        <span className="ra-review-card__verified">
                          <svg viewBox="0 0 24 24" width="11" height="11"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                          Verified
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* BOTTOM CTA BAR */}
                <div className="ra-rev__bottom-bar">
                  <div className="ra-rev__bottom-left">
                    <div className="ra-rev__bottom-score">
                      <span className="ra-rev__bottom-num">5.0</span>
                      <span className="ra-rev__bottom-stars">{[0,1,2,3,4].map(n => <Star key={n} size={16} fill="currentColor" />)}</span>
                    </div>
                    <div className="ra-rev__bottom-info">
                      <div className="ra-rev__bottom-count">{reviews.length}+ Verified Client Reviews</div>
                      <div className="ra-rev__bottom-sub">Reviews sourced from real clients across Pakistan</div>
                    </div>
                  </div>
                  <div className="ra-rev__bottom-actions">
                    <Button variant="outline" icon={<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>} href="https://share.google/I3PEGQ8uMA6DyWueH" target="_blank">View More on Google</Button>
                    <Button variant="primary" icon={<Plus />} href="https://share.google/I3PEGQ8uMA6DyWueH" target="_blank">Leave a Review</Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
        </>
      )}

      {subPage === 'faq' && (
        <>
        {/* FAQ SECTION — SEO Optimized */}
        <section className="ra-section ra-faq">
          <div className="ra-container">
            <div className="ra-section__header">
              <div className="ra-section__label">Common Questions</div>
              <h2 className="ra-section__title">Frequently Asked Questions</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Answers to the most common legal questions in Pakistan</p>
            </div>
            <div className="ra-faq__grid">
              {[
                { q: 'What is the best law firm in Lahore for tax cases?', a: 'RAI & Associates Law Firm is one of Lahore\'s most trusted law firms for tax cases. Led by Advocate Rai Afraz, a member of the Lahore Tax Bar Association (Punjab Bar Reg. No. 144840), the firm specializes in FBR tax disputes, income tax appeals, and sales tax litigation before all tax tribunals and courts in Pakistan.' },
                { q: 'How do I respond to an FBR tax notice?', a: 'Do NOT ignore any FBR notice. Contact a tax lawyer immediately. RAI & Associates specializes in responding to FBR notices under Section 114, 122, and 176 of the Income Tax Ordinance. Call Advocate Rai Afraz at 0304-4840937 for urgent tax notice assistance.' },
                { q: 'Can RAI & Associates help with FIA cybercrime cases?', a: 'Yes. RAI & Associates specializes in FIA cybercrime defense under PECA 2016. We handle online harassment, digital fraud, social media cases, PECA Section 19 & 20 cases, and all FIA Cybercrime Wing matters across Pakistan.' },
                { q: 'How to register a trademark in Pakistan?', a: 'Trademark registration is done through IPO Pakistan. RAI & Associates handles the complete process — trademark search, classification, TM-1 application filing, examination response, and registration certificate. Contact us at 0304-4840937 for a free consultation.' },
                { q: 'Where is RAI & Associates Law Firm located?', a: 'RAI & Associates has two offices in Lahore: (1) R&A Law Firm, 3-Fane Road, Tehreem Building, near Lahore High Court; (2) Tax Consultancy Office, near Eiffel Tower, Bahria Town, Lahore. Call: 0304-4840937 or WhatsApp: 03394249807.' },
                { q: 'What legal services does RAI & Associates offer?', a: 'We offer: Tax Law & FBR disputes, FIA Cybercrime defense, Corporate Law & SECP registration, Trademark & IP registration, Civil Litigation, Family Law & divorce, Criminal defense, Constitutional Law & writ petitions, Revenue Law, Property disputes, Environmental Law, and Labour Law.' },
                { q: 'How to get bail in a criminal case in Pakistan?', a: 'Contact RAI & Associates immediately after arrest. We apply for pre-arrest bail (anticipatory bail) before arrest or post-arrest bail after. Bail applications are filed in the Sessions Court or High Court depending on the offense. Call 0304-4840937 for urgent criminal matters.' },
                { q: 'How to file a writ petition in Lahore High Court?', a: 'A writ petition under Article 199 of the Constitution is filed when a fundamental right is violated or a public authority acts illegally. RAI & Associates has extensive experience filing writ petitions in the Lahore High Court for illegal detention, service matters, and government authority abuse.' },
              ].map((item, i) => (
                <div key={i} className="ra-faq__item">
                  <button className="ra-faq__q" onClick={e => { const el = e.currentTarget.nextElementSibling as HTMLElement; el.style.display = el.style.display === 'none' ? 'block' : 'none'; e.currentTarget.classList.toggle('open') }}>
                    <span>{item.q}</span>
                    <span className="ra-faq__arrow"><ChevronDown size={18} /></span>
                  </button>
                  <div className="ra-faq__a" style={{display:'none'}}>
                    <p>{item.a}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
        </>
      )}

      {subPage === 'resources' && (
        <>
        {/* RESOURCES */}
        <section className="ra-section ra-links">
          <div className="ra-container">
            <div className="ra-section__header">
              <div className="ra-section__label">Quick Access</div>
              <h2 className="ra-section__title">Important Links</h2>
              <div className="ra-divider ra-divider--center" />
              <p className="ra-section__subtitle">Direct access to Pakistan's key legal and regulatory portals</p>
            </div>
            <div className="ra-links__grid">
              {IMPORTANT_LINKS.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noopener noreferrer" className="ra-link-card" style={{'--lc': l.color} as React.CSSProperties}>
                  <div className="ra-link-card__name">{l.name}</div>
                  <div className="ra-link-card__full">{l.full}</div>
                  <div className="ra-link-card__desc">{l.desc}</div>
                  <div className="ra-link-card__arrow"><ArrowRight size={18} /></div>
                </a>
              ))}
            </div>
          </div>
        </section>
        </>
      )}

      {/* CONTACT */}
      {!subPage && (
      <section id="contact" className="ra-section ra-contact">
        <div className="ra-container">
          <div className="ra-section__header">
            <div className="ra-section__label">Get in Touch</div>
            <h2 className="ra-section__title">Contact Us</h2>
            <div className="ra-divider ra-divider--center" />
            <p className="ra-section__subtitle">Book a consultation with our advocates</p>
          </div>
          <div className="ra-contact__grid">
            <div className="ra-contact__info">
              <h3 className="ra-contact__info-title">Office Information</h3>
              <div className="ra-contact__details">
                <div className="ra-contact__detail"><div className="ra-contact__detail-icon"><MapPin size={20} /></div><div><div className="ra-contact__detail-label">R&A Law Firm</div><div className="ra-contact__detail-value">3-Fane Road, Tehreem Building, Lahore</div></div></div>
                <div className="ra-contact__detail"><div className="ra-contact__detail-icon"><MapPin size={20} /></div><div><div className="ra-contact__detail-label">Tax Consultancy Office</div><div className="ra-contact__detail-value">Near Eiffel Tower, Bahria Town, Lahore</div></div></div>
                <div className="ra-contact__detail"><div className="ra-contact__detail-icon"><Phone size={20} /></div><div><div className="ra-contact__detail-label">Call</div><a href="tel:+923044840937" className="ra-contact__detail-value ra-contact__link">+92 304 484 0937</a></div></div>
                <div className="ra-contact__detail"><div className="ra-contact__detail-icon"><MessageCircle size={20} /></div><div><div className="ra-contact__detail-label">WhatsApp</div><a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="ra-contact__detail-value ra-contact__link">+92 339 424 9807</a></div></div>
                <div className="ra-contact__detail"><div className="ra-contact__detail-icon"><Mail size={20} /></div><div><div className="ra-contact__detail-label">Email</div><a href="mailto:afrazrai4457@gmail.com" className="ra-contact__detail-value ra-contact__link">afrazrai4457@gmail.com</a></div></div>

                <div className="ra-contact__detail"><div className="ra-contact__detail-icon"><Clock size={20} /></div><div><div className="ra-contact__detail-label">Office Hours</div><div className="ra-contact__detail-value">Mon – Sat: 9:00 AM – 6:00 PM</div></div></div>
              </div>
            </div>
            <div className="ra-contact__form-wrap">
              <h3 className="ra-contact__form-title">Send Us a Message</h3>
              {submitted ? (
                <div className="ra-contact__success"><div className="ra-contact__success-icon"><Check size={28} /></div><p>Thank you! We will contact you shortly.</p></div>
              ) : (
                <form className="ra-contact__form" onSubmit={handleSubmit}>
                  <div className="ra-form__row">
                    <div className="ra-form__group"><label>Full Name *</label><input required placeholder="Your full name" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} /></div>
                    <div className="ra-form__group"><label>Phone Number *</label><input required placeholder="03XX XXXXXXX" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} /></div>
                  </div>
                  <div className="ra-form__group"><label>Email Address</label><input type="email" placeholder="your@email.com" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} /></div>
                  <div className="ra-form__group"><label>Subject *</label>
                    <select required value={formData.subject} onChange={e => setFormData({ ...formData, subject: e.target.value })}>
                      <option value="">Select a service</option>
                      <option>Tax Law</option><option>Civil Litigation</option><option>Corporate Law</option>
                      <option>Property & Real Estate</option><option>Family Law</option><option>Criminal Defense</option>
                      <option>Contract Drafting</option><option>Constitutional Law</option><option>Other</option>
                    </select>
                  </div>
                  <div className="ra-form__group"><label>Message *</label><textarea required rows={4} placeholder="Briefly describe your legal matter..." value={formData.message} onChange={e => setFormData({ ...formData, message: e.target.value })} /></div>
                  <Button type="submit" variant="primary" fullWidth>Send Message</Button>
                </form>
              )}
            </div>
          </div>

          {/* PRESENCE — offices and cities served */}
          <div className="ra-presence">
            <h3 className="ra-presence__title">Where We Practise</h3>
            <div className="ra-presence__grid">
              {[
                { city: 'Lahore', desc: 'Head Office, 3-Fane Road, Tehreem Building, near Lahore High Court', main: true },
                { city: 'Lahore', desc: 'Tax Consultancy Office, near Eiffel Tower, Bahria Town', main: false },
                { city: 'Islamabad', desc: 'Consultations and court appearances', main: false },
                { city: 'Karachi', desc: 'Sindh High Court and commercial court matters', main: false },
                { city: 'Multan', desc: 'Lahore High Court, Multan Bench', main: false },
                { city: 'Nankana Sahib', desc: 'District courts, civil and revenue matters', main: false },
              ].map((b, i) => (
                <div key={i} className={`ra-presence__item ${b.main ? 'ra-presence__item--main' : ''}`}>
                  <MapPin size={18} aria-hidden="true" />
                  <div>
                    <div className="ra-presence__city">{b.city}{b.main && <span className="ra-presence__badge">Head Office</span>}</div>
                    <div className="ra-presence__desc">{b.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>
      )}

      {/* FOOTER */}
      <footer className="ra-footer">
        <div className="ra-container">
          <div className="ra-footer__grid">
            <div className="ra-footer__brand">
              <img src="/uploads/upload_1.PNG" alt="RAI & Associates" className="ra-footer__logo" />
              <p className="ra-footer__brand-text">Committed to Justice since 1993. Trusted legal advocates serving Lahore and all of Pakistan.</p>

            </div>
            <div className="ra-footer__col">
              <h4>Services</h4>
              <ul>{SERVICES.slice(0, 4).map((s, i) => <li key={i}><button onClick={() => openPage('all-services')}>{s.title}</button></li>)}</ul>
            </div>
            <div className="ra-footer__col">
              <h4>More Services</h4>
              <ul>{SERVICES.slice(4).map((s, i) => <li key={i}><button onClick={() => openPage('all-services')}>{s.title}</button></li>)}</ul>
            </div>
            <div className="ra-footer__col">
              <h4>Contact</h4>
              <ul>
                <li className="ra-icon-text"><MapPin size={15} /> R&A Law Firm, 3-Fane Road, Tehreem Building, Lahore</li>
                <li className="ra-icon-text"><MapPin size={15} /> Near Eiffel Tower, Bahria Town, Lahore</li>
                <li><a href="tel:+923044840937" className="ra-icon-text"><Phone size={15} /> +92 304 484 0937</a></li>
                <li><a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="ra-icon-text"><MessageCircle size={15} /> +92 339 424 9807</a></li>
                <li><a href="mailto:afrazrai4457@gmail.com" className="ra-icon-text"><Mail size={15} /> afrazrai4457@gmail.com</a></li>
                <li><a href="https://www.raiandassociates.com.pk" target="_blank" rel="noopener noreferrer" className="ra-icon-text"><Globe size={15} /> www.raiandassociates.com.pk</a></li>
              </ul>
            </div>
          </div>
          <div className="ra-footer__social">
            <span className="ra-footer__social-label">Follow Us:</span>
            {/* Facebook R&A */}
            <a href="https://www.facebook.com/61577203114572" target="_blank" rel="noopener noreferrer" className="ra-footer__soc-btn ra-footer__soc-btn--fb" title="Facebook R&A">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            </a>
            {/* Facebook Rai Afraz */}
            <a href="https://www.facebook.com/raiafraz10" target="_blank" rel="noopener noreferrer" className="ra-footer__soc-btn ra-footer__soc-btn--fb" title="Facebook Rai Afraz">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
            </a>
            {/* TikTok */}
            <a href="https://www.tiktok.com/@rai_associates" target="_blank" rel="noopener noreferrer" className="ra-footer__soc-btn ra-footer__soc-btn--tt" title="TikTok">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>
            </a>
            {/* Instagram */}
            <a href="https://www.instagram.com/rai_associates10" target="_blank" rel="noopener noreferrer" className="ra-footer__soc-btn ra-footer__soc-btn--ig" title="Instagram">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
            </a>
            {/* YouTube */}
            <a href="https://www.youtube.com/@raiandassociates" target="_blank" rel="noopener noreferrer" className="ra-footer__soc-btn ra-footer__soc-btn--yt" title="YouTube">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
            </a>
            {/* WhatsApp */}
            <a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="ra-footer__soc-btn ra-footer__soc-btn--wa" title="WhatsApp">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
            </a>
          </div>
          <div className="ra-footer__legal-links">
            <a href="/privacy-policy">Privacy Policy</a>
            <span>·</span>
            <a href="/terms-of-service">Terms of Service</a>
            <span>·</span>
            <a href="/disclaimer">Disclaimer</a>
          </div>
          <div className="ra-footer__bottom">
            <span>© {new Date().getFullYear()} <span className="ra-brand-caps">RAI & ASSOCIATES</span> Law Firm. All Rights Reserved.</span>
            <span><a href="https://www.raiandassociates.com.pk" target="_blank" rel="noopener noreferrer" className="ra-footer__web">www.raiandassociates.com.pk</a> · Est. 1993 — Lahore, Pakistan</span>
          </div>
        </div>
      </footer>

      {/* LEFT SIDE SOCIAL ICONS */}
      <div className="ra-side-social">
        <a href="https://www.facebook.com/61577203114572" target="_blank" rel="noopener noreferrer" className="ra-side-social__link ra-side-social__fb" title="Facebook">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
        </a>
        <a href="https://www.instagram.com/rai_associates10" target="_blank" rel="noopener noreferrer" className="ra-side-social__link ra-side-social__ig" title="Instagram">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
        </a>
        <a href="https://www.youtube.com/@raiandassociates" target="_blank" rel="noopener noreferrer" className="ra-side-social__link ra-side-social__yt" title="YouTube">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
        </a>
        <a href="https://www.tiktok.com/@rai_associates" target="_blank" rel="noopener noreferrer" className="ra-side-social__link ra-side-social__tt" title="TikTok">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>
        </a>
        <a href="https://www.linkedin.com/company/rai-associates-law-firm" target="_blank" rel="noopener noreferrer" className="ra-side-social__link ra-side-social__li" title="LinkedIn">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
        </a>
        <div className="ra-side-social__line" />
      </div>

      {/* INSTALL MODAL */}
      {showInstallModal && (
        <div className="ra-install-overlay" onClick={() => setShowInstallModal(false)}>
          <div className="ra-install-modal" onClick={e => e.stopPropagation()}>
            <button className="ra-install-modal__close" aria-label="Close" onClick={() => setShowInstallModal(false)}><X size={20} /></button>
            <div className="ra-install-modal__logo">
              <img src="/uploads/upload_1.PNG" alt="RAI" />
            </div>
            <h3 className="ra-install-modal__title">Install RAI & Associates App</h3>
            {installModalType === 'ios' && (
              <div className="ra-install-modal__steps">
                <p className="ra-install-modal__desc">Add to your iPhone Home Screen in 3 easy steps:</p>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">1</span><span>Tap the <strong>Share</strong> button at the bottom of Safari</span></div>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">2</span><span>Scroll down and tap <strong>"Add to Home Screen"</strong></span></div>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">3</span><span>Tap <strong>"Add"</strong> to finish.</span></div>
              </div>
            )}
            {installModalType === 'android' && (
              <div className="ra-install-modal__steps">
                <p className="ra-install-modal__desc">Add to your Android Home Screen:</p>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">1</span><span>Tap the <strong>Menu</strong> in your browser</span></div>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">2</span><span>Tap <strong>"Add to Home Screen"</strong></span></div>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">3</span><span>Tap <strong>"Add"</strong> to finish.</span></div>
              </div>
            )}
            {installModalType === 'fallback' && (
              <div className="ra-install-modal__steps">
                <p className="ra-install-modal__desc">Access our app instantly from your browser:</p>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">1</span><span>Open this site in <strong>Chrome</strong> or <strong>Edge</strong></span></div>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">2</span><span>Click the <strong>Install</strong> icon in the address bar</span></div>
                <div className="ra-install-modal__step"><span className="ra-install-modal__num">3</span><span>Click <strong>"Install"</strong> to finish.</span></div>
              </div>
            )}
            <Button variant="primary" fullWidth onClick={() => setShowInstallModal(false)}>Got It</Button>
          </div>
        </div>
      )}

      {/* WHATSAPP FLOATING BUTTON */}
      <a href="https://wa.me/923394249807" target="_blank" rel="noopener noreferrer" className="ra-wa-float" title="Chat on WhatsApp">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
        <span className="ra-wa-float__pulse" />
      </a>

      {/* AI CHATBOT FLOATING BUTTON */}
      <AiChatbot />

      {/* SERVICE DETAIL PAGE OVERLAY */}
      {activeServicePage && (
        <div className="svc-overlay">
          {siteNav}
          <ServiceDetail
            serviceKey={activeServicePage}
            onBack={() => setActiveServicePage(null)}
            onContact={() => { setActiveServicePage(null); setTimeout(() => scrollTo('contact'), 100) }}
          />
        </div>
      )}
    </div>
  )
}
