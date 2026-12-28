// What each CMS section edits and where it appears on the website.
import type { ArticleManagerConfig } from './ArticleManager'
import type { CollectionConfig, Item } from './CollectionManager'
import { uploadMedia } from './api'
import { caseCoverUrl } from '../../lib/cms'

const PRACTICE_CATEGORIES = ['Tax Law', 'Cybercrime & FIA', 'Intellectual Property', 'Corporate Law', 'Civil Litigation', 'Criminal Law', 'Family Law', 'Environmental Law', 'Revenue Law', 'Constitutional Law', 'Case Law', 'General Legal Advice']

export const BLOG: ArticleManagerConfig = {
  title: 'Blogs', noun: 'blog post', path: '/api/blog', publicPath: '/blog/', folder: 'blog', categories: PRACTICE_CATEGORIES,
}

export const ARTICLES: ArticleManagerConfig = {
  title: 'Legal Articles', noun: 'legal article', path: '/api/blog-articles', publicPath: '/articles/', folder: 'articles', categories: PRACTICE_CATEGORIES,
}

const fileType = (info: { type: string; name: string }) => ({ file_type: info.type === 'application/pdf' ? 'pdf' : (info.name.split('.').pop() || '').toLowerCase() })

export const MEMBERSHIPS: CollectionConfig = {
  title: 'Memberships', noun: 'membership', path: '/api/memberships', folder: 'memberships', ordered: true,
  publicHint: 'Shown on Explore › Memberships & Case Record (top grid)',
  defaults: { icon: 'landmark', published: true },
  fields: [
    { name: 'title', label: 'Body / institution', type: 'text', required: true, max: 200 },
    { name: 'reference', label: 'Registration / status line', type: 'text', max: 200, hint: 'e.g. Registration No. 144840, Active Member' },
    { name: 'description', label: 'Description', type: 'textarea', max: 2000 },
    { name: 'icon', label: 'Icon', type: 'select', side: true, required: true, options: [
      { value: 'landmark', label: 'Court / bar council' }, { value: 'scale', label: 'Scales' }, { value: 'building', label: 'Building' },
      { value: 'clipboard', label: 'Tribunal / clipboard' }, { value: 'search', label: 'Investigation' }, { value: 'globe', label: 'Globe' },
      { value: 'graduation', label: 'Graduation cap' }, { value: 'award', label: 'Award' }, { value: 'briefcase', label: 'Briefcase' }, { value: 'scroll', label: 'Scroll' },
    ] },
    { name: 'highlight', label: 'Card accent', type: 'select', side: true, options: [{ value: 'harvard', label: 'Crimson' }, { value: 'stanford', label: 'Blue' }, { value: 'intl', label: 'Gold' }] },
    { name: 'file_url', label: 'Certificate or document (optional)', type: 'media', media: 'image-or-pdf', side: true },
  ],
  card: m => ({ title: m.title, lines: [m.reference, m.description?.slice(0, 120)], file: m.file_url }),
}

export const CASE_RECORDS: CollectionConfig = {
  title: 'Case Records', noun: 'case record', path: '/api/case-records', folder: 'case-records', ordered: true,
  publicHint: 'Shown on Explore › Memberships & Case Record (Case Laws)',
  defaults: { court: 'Lahore High Court, Lahore', published: true },
  fields: [
    { name: 'title', label: 'Case title / number', type: 'text', required: true, max: 200, hint: 'e.g. STR No. 115558 of 2017' },
    { name: 'parties', label: 'Parties', type: 'text', max: 400 },
    { name: 'outcome', label: 'Outcome', type: 'text', max: 400 },
    { name: 'summary', label: 'Summary (optional)', type: 'textarea', max: 4000 },
    { name: 'image_url', label: 'Judgment image', type: 'media', media: 'image', hint: 'Shown on the card; opens full size when clicked' },
    { name: 'file_url', label: 'Judgment PDF (optional)', type: 'media', media: 'pdf' },
    { name: 'court', label: 'Court', type: 'suggest', side: true, required: true, max: 200 },
    { name: 'category', label: 'Category', type: 'suggest', side: true, max: 120, options: [{ value: 'Tax Law — Sales Tax', label: '' }, { value: 'Tax Law — Income Tax', label: '' }] },
    { name: 'decision_date', label: 'Decision date', type: 'text', side: true, max: 100, hint: 'e.g. 09.09.2025' },
    { name: 'judges', label: 'Judges', type: 'text', side: true, max: 300 },
  ],
  card: c => ({ title: c.title, lines: [c.court, c.parties, c.decision_date], image: c.image_url, file: c.file_url, tag: c.category }),
}

const COURTS = ['Supreme Court of Pakistan', 'Federal Shariat Court', 'Lahore High Court', 'Islamabad High Court', 'Sindh High Court', 'Peshawar High Court', 'Balochistan High Court', 'Appellate Tribunal Inland Revenue', 'Federal Tax Ombudsman', 'Customs Appellate Tribunal']
const CASE_LAW_CATEGORIES = ['Income Tax', 'Sales Tax', 'Customs', 'Constitutional', 'Civil', 'Criminal', 'Family', 'Corporate', 'Banking', 'Property & Revenue', 'Labour', 'Cybercrime']

// The cover of a case is the first page of its PDF, stored next to it.
async function uploadCaseCover(token: string, pdf: File, pdfLink: string) {
  const { pdfCover } = await import('./pdfCover')
  const { cover } = await pdfCover(pdf, 720, 'image/jpeg')
  if (cover) await uploadMedia(token, cover, 'case-law', pdfLink)
}

// Makes covers for judgments that were uploaded before covers existed. Returns whether any was made.
async function addMissingCaseCovers(items: Item[], token: string) {
  let made = false
  for (const { file_url: link } of items) {
    if (!link?.includes('/storage/v1/object/public/')) continue
    const cover = caseCoverUrl(link)
    if (!cover) continue
    try {
      if ((await fetch(cover, { method: 'HEAD', cache: 'no-store' })).ok) continue
      const r = await fetch(link)
      if (!r.ok) continue
      await uploadCaseCover(token, new File([await r.blob()], 'judgment.pdf', { type: 'application/pdf' }), link)
      made = true
    } catch (e) { console.warn('Cover not made:', (e as Error).message) }
  }
  return made
}

export const CASE_LAWS: CollectionConfig = {
  title: 'Case Law', noun: 'case law', path: '/api/caselaws', folder: 'case-law',
  publicHint: 'Shown on Explore › Knowledge › Case Law, where visitors can read and download the PDF',
  defaults: { court: 'Lahore High Court', year: String(new Date().getFullYear()), published: true },
  fields: [
    { name: 'title', label: 'Case title', type: 'text', required: true, max: 250, hint: 'e.g. Commissioner Inland Revenue v. ABC (Pvt) Ltd' },
    { name: 'citation', label: 'Citation', type: 'text', max: 200, hint: 'e.g. 2024 PTD 1234, 2023 SCMR 567' },
    { name: 'parties', label: 'Parties', type: 'text', max: 400 },
    { name: 'summary', label: 'Summary / headnote', type: 'textarea', max: 6000, hint: 'What the court decided and why it matters. You can use ## for a heading, - for a list and **bold**.' },
    { name: 'file_url', label: 'Judgment PDF (optional)', type: 'media', media: 'pdf', hint: 'Visitors can read it on the page and download it. Its first page becomes the cover. Without a PDF the page shows only the summary.',
      afterUpload: async ({ info, file, token }) => { await uploadCaseCover(token, file, info.url); return {} } },
    { name: 'court', label: 'Court', type: 'suggest', side: true, required: true, max: 200, options: COURTS.map(c => ({ value: c, label: '' })) },
    { name: 'category', label: 'Category', type: 'suggest', side: true, required: true, max: 120, options: CASE_LAW_CATEGORIES.map(c => ({ value: c, label: '' })) },
    { name: 'year', label: 'Year', type: 'text', side: true, required: true, max: 4, hint: 'e.g. 2024' },
    { name: 'decision_date', label: 'Decision date', type: 'text', side: true, max: 100, hint: 'e.g. 09.09.2025' },
    { name: 'judges', label: 'Judges', type: 'text', side: true, max: 300 },
  ],
  card: c => ({ title: c.title, lines: [[c.court, c.year].filter(Boolean).join(' · '), c.citation], image: caseCoverUrl(c.file_url) || undefined, file: c.file_url, tag: c.category }),
  afterLoad: addMissingCaseCovers,
}

const LIBRARY_CATEGORIES = ['Statutes & Acts', 'Codes & Rules', 'Constitutional Law', 'Taxation', 'Corporate & Commercial', 'Criminal Law', 'Civil & Procedure', 'Family Law', 'Property Law', 'Human Rights', 'Legal Research', 'E-Books']
const fmtSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export const LIBRARY: CollectionConfig = {
  title: 'E-Library', noun: 'book', path: '/api/library', folder: 'library',
  publicHint: 'Shown on Explore › Knowledge › E-Library, where visitors can read the PDF online and download it',
  defaults: { category: 'Statutes & Acts', language: 'English', featured: false, published: true },
  extra: ['file_size'],
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true, max: 250, hint: 'e.g. The Income Tax Ordinance, 2001' },
    { name: 'author', label: 'Author / issued by', type: 'text', max: 200, hint: 'e.g. Government of Pakistan, or the writer' },
    { name: 'description', label: 'Description', type: 'textarea', max: 6000, hint: 'What the book covers and who it is useful for. You can use ## for a heading, - for a list and **bold**.' },
    {
      name: 'file_url', label: 'Book PDF', type: 'media', media: 'pdf', required: true,
      hint: 'Up to 50 MB. A cover is made from the first page if you have not added one.',
      afterUpload: async ({ info, file, token, form }) => {
        const out: Record<string, string | number> = { file_size: info.size ?? file.size }
        const { pdfCover } = await import('./pdfCover')
        const { cover, pages } = await pdfCover(file)
        if (pages) out.pages = String(pages)
        if (cover && !String(form.cover_url || '').trim()) out.cover_url = (await uploadMedia(token, cover, 'library')).url
        return out
      },
    },
    { name: 'cover_url', label: 'Cover image', type: 'media', media: 'image', hint: 'Made automatically from the PDF; upload one to replace it' },
    { name: 'category', label: 'Category', type: 'suggest', side: true, required: true, max: 120, options: LIBRARY_CATEGORIES.map(c => ({ value: c, label: '' })) },
    { name: 'publisher', label: 'Publisher', type: 'text', side: true, max: 200 },
    { name: 'year', label: 'Year', type: 'text', side: true, max: 4, hint: 'e.g. 2024' },
    { name: 'language', label: 'Language', type: 'suggest', side: true, max: 60, options: ['English', 'Urdu', 'English & Urdu'].map(c => ({ value: c, label: '' })) },
    { name: 'pages', label: 'Pages', type: 'text', side: true, max: 6, hint: 'Filled in from the PDF' },
    { name: 'featured', label: 'Featured', type: 'select', side: true, required: true, options: [{ value: 'false', label: 'No' }, { value: 'true', label: 'Yes, show it first' }] },
  ],
  card: b => ({ title: b.title, lines: [[b.author, b.category].filter(Boolean).join(' · '), [b.pages ? `${b.pages} pages` : '', b.file_size ? fmtSize(b.file_size) : '', `${b.views || 0} views`, `${b.downloads || 0} downloads`].filter(Boolean).join(' · ')], image: b.cover_url, file: b.file_url, tag: b.featured ? 'Featured' : b.category }),
}

export const CERTIFICATES: CollectionConfig = {
  title: 'Certificate Gallery', noun: 'certificate', path: '/api/certificates', folder: 'certificates', ordered: true,
  publicHint: 'Shown on Explore › Certificate Gallery',
  defaults: { category: 'Membership', published: true },
  requireOneOf: [['image_url', 'file_url'], 'Upload a certificate image or PDF'],
  extra: ['file_type'],
  fields: [
    { name: 'title', label: 'Certificate title', type: 'text', required: true, max: 200 },
    { name: 'issued_by', label: 'Issued by', type: 'text', required: true, max: 300 },
    { name: 'recipient', label: 'Recipient', type: 'text', max: 200 },
    { name: 'description', label: 'Description', type: 'textarea', max: 2000 },
    { name: 'image_url', label: 'Certificate image', type: 'media', media: 'image' },
    { name: 'file_url', label: 'Certificate PDF (optional)', type: 'media', media: 'pdf', onUpload: fileType },
    { name: 'category', label: 'Type', type: 'suggest', side: true, required: true, max: 80, options: ['Membership', 'Academic', 'Internship', 'Recognition', 'Training', 'Legal Training'].map(v => ({ value: v, label: v })) },
    { name: 'issued_date', label: 'Issue date', type: 'text', side: true, max: 100, hint: 'e.g. 25 July 2025' },
  ],
  card: c => ({ title: c.title, lines: [c.issued_by, c.issued_date], image: c.image_url, file: c.file_url, tag: c.category }),
}

export const NEWS: CollectionConfig = {
  title: 'News & Events', noun: 'news or event', path: '/api/news-events', folder: 'news',
  publicHint: 'Shown on Explore › News & Events (newest date first)',
  defaults: { type: 'news', published: true },
  extra: ['file_name', 'file_type'],
  fields: [
    { name: 'title', label: 'Title', type: 'text', required: true, max: 200 },
    { name: 'description', label: 'Description', type: 'textarea', max: 5000 },
    { name: 'image_url', label: 'Photo', type: 'media', media: 'image' },
    { name: 'video_url', label: 'Video (optional)', type: 'media', media: 'video', hint: 'Upload an MP4 or paste a YouTube/Facebook link' },
    { name: 'file_url', label: 'Attachment (optional PDF)', type: 'media', media: 'pdf', onUpload: info => ({ file_name: info.name, file_type: info.type }) },
    { name: 'type', label: 'Type', type: 'select', side: true, required: true, options: [{ value: 'news', label: 'News / announcement' }, { value: 'event', label: 'Event / activity' }] },
    { name: 'event_date', label: 'Date', type: 'date', side: true },
    { name: 'location', label: 'Location', type: 'text', side: true, max: 200 },
  ],
  card: n => ({ title: n.title, lines: [[n.event_date, n.location].filter(Boolean).join(' · ')], image: n.image_url, file: n.file_url, tag: n.type === 'event' ? 'Event' : 'News' }),
}

export const FAQS: CollectionConfig = {
  title: 'FAQ', noun: 'question', path: '/api/faqs', folder: 'faqs', ordered: true, noThumb: true,
  publicHint: 'Shown on Explore › FAQ',
  defaults: { published: true },
  fields: [
    { name: 'question', label: 'Question', type: 'text', required: true, max: 300 },
    { name: 'answer', label: 'Answer', type: 'textarea', required: true, max: 4000 },
  ],
  card: f => ({ title: f.question, lines: [f.answer?.slice(0, 160) + (f.answer?.length > 160 ? '…' : '')] }),
}

export const PORTALS: CollectionConfig = {
  title: 'Official Legal Portals', noun: 'portal', path: '/api/legal-portals', folder: 'portals', ordered: true,
  publicHint: 'Shown on Explore › Official Legal Portals',
  defaults: { color: '#1a5276', published: true },
  fields: [
    { name: 'name', label: 'Short name', type: 'text', required: true, max: 40, hint: 'e.g. FBR' },
    { name: 'full_name', label: 'Full name', type: 'text', max: 200, hint: 'e.g. Federal Board of Revenue' },
    { name: 'url', label: 'Website link', type: 'url', required: true, max: 2000 },
    { name: 'description', label: 'What it is for', type: 'text', max: 200, hint: 'e.g. Tax filing, NTN, ATL status' },
    { name: 'color', label: 'Card colour', type: 'color', side: true },
  ],
  card: p => ({ title: p.name, lines: [p.full_name, p.url], color: p.color }),
}

export const REVIEWS: CollectionConfig = {
  title: 'Client Reviews', noun: 'review', path: '/api/reviews', folder: 'reviews', ordered: true, noThumb: true,
  publicHint: 'Shown on Explore › Client Reviews (slider and grid)',
  defaults: { rating: '5', published: true },
  fields: [
    { name: 'name', label: 'Client name', type: 'text', required: true, max: 120 },
    { name: 'review', label: 'Review', type: 'textarea', required: true, max: 3000 },
    { name: 'rating', label: 'Rating', type: 'select', side: true, required: true, options: ['5', '4', '3', '2', '1'].map(v => ({ value: v, label: '★'.repeat(Number(v)) + ` (${v})` })) },
    { name: 'city', label: 'City', type: 'text', side: true, max: 120 },
    { name: 'service', label: 'Service', type: 'suggest', side: true, max: 120, options: ['Tax Law', 'Corporate Law', 'Cybercrime & FIA', 'Civil Litigation', 'Family Law', 'Criminal Law', 'Intellectual Property'].map(v => ({ value: v, label: v })) },
  ],
  card: r => ({ title: `${r.name} · ${'★'.repeat(Number(r.rating) || 0)}`, lines: [[r.city, r.service].filter(Boolean).join(' · '), r.review?.slice(0, 160)] }),
}
