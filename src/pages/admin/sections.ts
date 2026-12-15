// What each CMS section edits and where it appears on the website.
import type { ArticleManagerConfig } from './ArticleManager'
import type { CollectionConfig } from './CollectionManager'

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
