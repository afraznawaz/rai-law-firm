import supabase from '../config/supabase.js';
import { validate, parseId, slugify, isEmail } from '../lib/validate.js';
import { removeMedia } from '../lib/storage.js';
import { readCaseCovers, setCaseCover } from '../lib/caseCovers.js';

// Content managed from the admin CMS. Every resource gets the same handlers:
//   GET    list (public: published only; ?admin=1: everything, admin-only via the route)
//   GET    ?id= / ?slug= one item (same visibility rules)
//   POST   create   (admin)       PUT  update by id, partial (admin)
//   DELETE by id    (admin)
// Bodies are validated against the resource's field spec; HTML is sanitised.

const ARTICLE_FIELDS = {
  title: { type: 'string', required: true, max: 200 },
  slug: { type: 'slug', label: 'URL slug' },
  category: { type: 'string', required: true, max: 80 },
  excerpt: { type: 'text', required: true, max: 600, label: 'summary' },
  content: { type: 'html', required: true },
  content_format: { type: 'enum', values: ['html', 'text'], default: 'html' },
  cover_image: { type: 'url', label: 'featured image' },
  video_url: { type: 'url', label: 'video link' },
  author: { type: 'string', required: true, max: 120 },
  author_title: { type: 'string', max: 120, label: 'author title' },
  author_bio: { type: 'text', max: 1000, label: 'author bio' },
  author_image: { type: 'url', label: 'author photo' },
  tags: { type: 'tags' },
  published: { type: 'bool', default: false },
  published_at: { type: 'datetime', label: 'publication date' },
  seo_title: { type: 'string', max: 120, label: 'SEO title' },
  seo_description: { type: 'text', max: 320, label: 'meta description' },
  seo_keywords: { type: 'string', max: 300, label: 'SEO keywords' },
  og_image: { type: 'url', label: 'social share image' },
  social_links: { type: 'social' },
};

export const RESOURCES = {
  blog: { table: 'blog_posts', fields: ARTICLE_FIELDS, slug: true, scheduled: true, order: [['published_at', false], ['created_at', false]] },
  articles: { table: 'blog_articles', fields: ARTICLE_FIELDS, slug: true, scheduled: true, order: [['published_at', false], ['created_at', false]] },
  memberships: {
    table: 'memberships',
    fields: {
      title: { type: 'string', required: true, max: 200 },
      reference: { type: 'string', max: 200, label: 'registration / status line' },
      description: { type: 'text', max: 2000 },
      icon: { type: 'enum', values: ['landmark', 'scale', 'building', 'clipboard', 'search', 'globe', 'graduation', 'award', 'briefcase', 'scroll'], default: 'scroll' },
      highlight: { type: 'enum', values: ['harvard', 'stanford', 'intl'], label: 'card accent' },
      image_url: { type: 'url', label: 'image' },
      file_url: { type: 'url', label: 'document' },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
    },
    order: [['sort_order', true], ['created_at', false]],
  },
  caseRecords: {
    table: 'case_records',
    fields: {
      title: { type: 'string', required: true, max: 200 },
      court: { type: 'string', required: true, max: 200 },
      parties: { type: 'string', max: 400 },
      decision_date: { type: 'string', max: 100, label: 'decision date' },
      judges: { type: 'string', max: 300 },
      outcome: { type: 'string', max: 400 },
      category: { type: 'string', max: 120 },
      summary: { type: 'text', max: 4000 },
      image_url: { type: 'url', label: 'judgment image' },
      file_url: { type: 'url', label: 'judgment PDF' },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
    },
    order: [['sort_order', true], ['created_at', false]],
  },
  // Case Law library (Explore › Knowledge › Case Law): summaries, with the judgment PDF when there is one.
  caseLaws: {
    table: 'case_laws',
    slug: true,
    fields: {
      title: { type: 'string', required: true, max: 250 },
      slug: { type: 'slug', label: 'URL slug' },
      citation: { type: 'string', max: 200 },
      court: { type: 'string', required: true, max: 200 },
      year: { type: 'int', required: true, min: 1900, max: 2100 },
      category: { type: 'string', required: true, max: 120 },
      parties: { type: 'string', max: 400 },
      judges: { type: 'string', max: 300 },
      decision_date: { type: 'string', max: 100, label: 'decision date' },
      summary: { type: 'text', max: 6000 },
      file_url: { type: 'url', label: 'judgment PDF' },
      cover_url: { type: 'url', label: 'cover image' },
      published: { type: 'bool', default: false },
    },
    order: [['year', false], ['created_at', false]],
    files: ['file_url'],
    // cover_url is kept outside the table (lib/caseCovers.js).
    covers: { read: readCaseCovers, set: setCaseCover },
  },
  // E-Library (Explore › Knowledge › E-Library): books and documents to read and download.
  library: {
    table: 'library_books',
    slug: true,
    fields: {
      title: { type: 'string', required: true, max: 250 },
      slug: { type: 'slug', label: 'URL slug' },
      author: { type: 'string', max: 200 },
      category: { type: 'string', required: true, max: 120 },
      description: { type: 'text', max: 6000 },
      publisher: { type: 'string', max: 200 },
      year: { type: 'int', min: 1800, max: 2100 },
      language: { type: 'string', max: 60 },
      pages: { type: 'int', min: 1, max: 100000 },
      file_size: { type: 'int', min: 0, max: 2147483647, label: 'file size' },
      cover_url: { type: 'url', label: 'cover image' },
      file_url: { type: 'url', required: true, label: 'book PDF' },
      featured: { type: 'bool', default: false },
      published: { type: 'bool', default: false },
    },
    order: [['featured', false], ['created_at', false]],
    files: ['file_url', 'cover_url'],
  },
  certificates: {
    table: 'certificates',
    fields: {
      title: { type: 'string', required: true, max: 200 },
      issued_by: { type: 'string', required: true, max: 300, label: 'issued by' },
      recipient: { type: 'string', max: 200 },
      description: { type: 'text', max: 2000 },
      issued_date: { type: 'string', max: 100, label: 'issue date' },
      category: { type: 'string', required: true, max: 80, label: 'type' },
      image_url: { type: 'url', label: 'certificate image' },
      file_url: { type: 'url', label: 'certificate PDF' },
      file_type: { type: 'string', max: 20 },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
    },
    order: [['sort_order', true], ['created_at', false]],
    requireOneOf: [['image_url', 'file_url'], 'Upload a certificate image or PDF'],
  },
  newsEvents: {
    table: 'news_events_v2',
    fields: {
      title: { type: 'string', required: true, max: 200 },
      type: { type: 'enum', required: true, values: ['news', 'event'] },
      description: { type: 'text', max: 5000 },
      image_url: { type: 'url', label: 'image' },
      video_url: { type: 'url', label: 'video' },
      file_url: { type: 'url', label: 'attachment' },
      file_name: { type: 'string', max: 200 },
      file_type: { type: 'string', max: 100 },
      event_date: { type: 'string', max: 40, label: 'date' },
      location: { type: 'string', max: 200 },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
    },
    order: [['event_date', false], ['created_at', false]],
  },
  faqs: {
    table: 'faqs',
    fields: {
      question: { type: 'string', required: true, max: 300 },
      answer: { type: 'text', required: true, max: 4000 },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
    },
    order: [['sort_order', true], ['created_at', false]],
  },
  legalPortals: {
    table: 'legal_portals',
    fields: {
      name: { type: 'string', required: true, max: 40, label: 'short name' },
      full_name: { type: 'string', max: 200, label: 'full name' },
      url: { type: 'url', required: true, label: 'website link' },
      description: { type: 'string', max: 200 },
      color: { type: 'color', default: '#1a5276', label: 'card colour' },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
    },
    order: [['sort_order', true], ['created_at', false]],
  },
  reviews: {
    table: 'reviews',
    fields: {
      name: { type: 'string', required: true, max: 120, label: 'client name' },
      city: { type: 'string', max: 120 },
      service: { type: 'string', max: 120 },
      rating: { type: 'int', required: true, min: 1, max: 5, label: 'rating (1 to 5)' },
      review: { type: 'text', required: true, max: 3000, label: 'review text' },
      sort_order: { type: 'int', min: 0, max: 100000, label: 'display order' },
      published: { type: 'bool', default: false },
      status: { type: 'enum', values: ['pending', 'approved'], default: 'approved' },
    },
    order: [['sort_order', true], ['created_at', false]],
    // The reviewer's email (client submissions) is for the firm only.
    publicColumns: 'id,name,city,service,rating,review,sort_order,created_at',
    // Client submissions waiting for approval are listed apart (?status=pending).
    adminList: (q, req) => (req.query.status === 'pending' ? q.eq('status', 'pending') : q.neq('status', 'pending')),
  },
};

class HttpError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}

function dbError(error) {
  if (error?.code === '23505') return new HttpError(409, 'That URL slug is already used by another item. Choose a different slug.', { slug: 'Already in use' });
  if (error?.code === 'PGRST116') return new HttpError(404, 'Not found');
  return error;
}

function send(res, err) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, ...(err.fields ? { fields: err.fields } : {}) });
  throw err;
}

function publicFilter(query, def) {
  query = query.eq('published', true);
  if (def.scheduled) query = query.lte('published_at', new Date().toISOString());
  return query;
}

function ordered(query, def) {
  for (const [col, ascending] of def.order) query = query.order(col, { ascending, nullsFirst: false });
  return query;
}

function validated(def, body, partial) {
  const input = { ...body };
  if (def.slug && !partial && !input.slug && input.title) input.slug = slugify(input.title);
  if (def.slug && partial && 'slug' in input && !input.slug && input.title) input.slug = slugify(input.title);
  const { data, errors } = validate(def.fields, input, { partial });
  if (def.requireOneOf && !partial) {
    const [cols, msg] = def.requireOneOf;
    if (!cols.some((c) => data[c])) errors[cols[0]] = msg;
  }
  if (Object.keys(errors).length) throw new HttpError(400, Object.values(errors)[0], errors);
  if (def.scheduled && !partial && !data.published_at) data.published_at = new Date().toISOString();
  return data;
}

// Uploaded files are removed from storage with the item that used them (best effort).
async function oldFiles(def, id, data) {
  if (!def.files || !def.files.some((c) => c in data)) return null;
  const { data: row } = await supabase.from(def.table).select(def.files.join(',')).eq('id', id).maybeSingle();
  return row || null;
}

// Adds cover_url to rows whose covers are kept outside the table. A public page still
// works without them; the admin gets an error, so that saving can't clear a cover.
async function withCovers(def, rows, isAdmin) {
  if (!def.covers) return rows;
  let covers = {};
  try { covers = await def.covers.read(); } catch (e) {
    if (isAdmin) throw e;
    console.warn('[cms] covers not read:', e.message);
  }
  return rows.map((r) => ({ ...r, cover_url: covers[r.id] || null }));
}

// Takes cover_url out of the validated data when it is kept outside the table.
function takeCover(def, data) {
  if (!def.covers || !('cover_url' in data)) return undefined;
  const cover = data.cover_url || null;
  delete data.cover_url;
  return cover;
}

export function handlers(def) {
  const isAdmin = (req) => !!req.query.admin;

  async function list(req, res) {
    try {
      const { id, slug, category, tag, limit } = req.query;
      if (id || slug) {
        let q = supabase.from(def.table).select(isAdmin(req) ? '*' : def.publicColumns || '*');
        if (id) {
          const n = parseId(id);
          if (!n) throw new HttpError(400, 'Invalid id');
          q = q.eq('id', n);
        } else q = q.eq('slug', String(slug));
        if (!isAdmin(req)) q = publicFilter(q, def);
        const { data, error } = await q.maybeSingle();
        if (error) throw dbError(error);
        if (!data) throw new HttpError(404, 'Not found');
        return res.status(200).json((await withCovers(def, [data], isAdmin(req)))[0]);
      }
      let q = supabase.from(def.table).select(isAdmin(req) ? '*' : def.publicColumns || '*');
      if (!isAdmin(req)) q = publicFilter(q, def);
      else if (def.adminList) q = def.adminList(q, req);
      if (category) q = q.eq('category', String(category));
      if (tag && def.fields.tags) q = q.contains('tags', [String(tag)]);
      q = ordered(q, def);
      const n = Number(limit);
      if (Number.isInteger(n) && n > 0) q = q.limit(Math.min(n, 200));
      const { data, error } = await q;
      if (error) throw dbError(error);
      res.status(200).json(await withCovers(def, Array.isArray(data) ? data : [], isAdmin(req)));
    } catch (err) { send(res, err); }
  }

  async function create(req, res) {
    try {
      const data = validated(def, req.body || {}, false);
      const cover = takeCover(def, data);
      const { data: row, error } = await supabase.from(def.table).insert(data).select().single();
      if (error) throw dbError(error);
      if (cover) {
        try { await def.covers.set(row.id, cover); } catch (e) {
          // Not saved without its picture: the admin can simply try again.
          await supabase.from(def.table).delete().eq('id', row.id);
          throw e;
        }
      }
      res.status(201).json(def.covers ? { ...row, cover_url: cover || null } : row);
    } catch (err) { send(res, err); }
  }

  async function update(req, res) {
    try {
      const id = parseId(req.body?.id);
      if (!id) throw new HttpError(400, 'A valid id is required');
      const { id: _ignored, ...body } = req.body; // eslint-disable-line no-unused-vars
      const data = validated(def, body, true);
      if (!Object.keys(data).length) throw new HttpError(400, 'Nothing to update');
      const cover = takeCover(def, data);
      if (!Object.keys(data).length) data.updated_at = new Date().toISOString();
      const before = await oldFiles(def, id, data);
      const { data: row, error } = await supabase.from(def.table).update(data).eq('id', id).select().maybeSingle();
      if (error) throw dbError(error);
      if (!row) throw new HttpError(404, 'Not found');
      const oldCover = cover === undefined ? null : await def.covers.set(id, cover);
      res.status(200).json((await withCovers(def, [row], true))[0]);
      // A replaced PDF or cover is no longer used anywhere.
      if (before) removeMedia(def.files.map((c) => (c in data && data[c] !== before[c] ? before[c] : null)));
      if (oldCover && oldCover !== cover) removeMedia([oldCover]);
    } catch (err) { send(res, err); }
  }

  async function remove(req, res) {
    try {
      const id = parseId(req.body?.id ?? req.query.id);
      if (!id) throw new HttpError(400, 'A valid id is required');
      const { data, error } = await supabase.from(def.table).delete().eq('id', id).select(def.files ? ['id', ...def.files].join(',') : 'id');
      if (error) throw dbError(error);
      if (!data?.length) throw new HttpError(404, 'Not found');
      res.status(200).json({ ok: true });
      if (def.files) removeMedia(def.files.map((c) => data[0][c]));
      if (def.covers) {
        def.covers.set(id, null).then((old) => removeMedia([old]))
          .catch((e) => console.warn('[cms] cover not removed:', e.message));
      }
    } catch (err) { send(res, err); }
  }

  return { list, create, update, remove };
}

export const blog = handlers(RESOURCES.blog);
export const articles = handlers(RESOURCES.articles);
export const memberships = handlers(RESOURCES.memberships);
export const caseRecords = handlers(RESOURCES.caseRecords);
export const caseLaws = handlers(RESOURCES.caseLaws);
export const library = handlers(RESOURCES.library);
export const certificates = handlers(RESOURCES.certificates);
export const newsEvents = handlers(RESOURCES.newsEvents);
export const faqs = handlers(RESOURCES.faqs);
export const legalPortals = handlers(RESOURCES.legalPortals);
export const reviews = handlers(RESOURCES.reviews);

// POST /api/review-submissions (public, rate limited): a visitor's review.
// Saved hidden as "pending" until an admin approves it in Client Reviews.
const SUBMISSION_FIELDS = {
  name: { type: 'string', required: true, max: 120, label: 'your name' },
  city: { type: 'string', max: 120 },
  service: { type: 'string', max: 120 },
  rating: { type: 'int', required: true, min: 1, max: 5, label: 'rating (1 to 5)' },
  review: { type: 'text', required: true, max: 2000, label: 'your review' },
  email: { type: 'string', max: 254 },
};
export async function submitReview(req, res) {
  try {
    const body = req.body || {};
    // Bots fill the hidden "hp_check" field; pretend success and save nothing.
    if (body.hp_check) {
      console.warn('[reviews] submission dropped by the bot check');
      return res.status(201).json({ ok: true });
    }
    const { data, errors } = validate(SUBMISSION_FIELDS, body, { partial: false });
    if (data.review && data.review.length < 20) errors.review = 'Please write at least 20 characters';
    if (data.email && !isEmail(data.email)) errors.email = 'Please enter a valid email address, or leave it empty';
    if (Object.keys(errors).length) throw new HttpError(400, Object.values(errors)[0], errors);
    const { error } = await supabase.from('reviews')
      .insert({ ...data, published: false, status: 'pending', source: 'client', sort_order: 0 });
    if (error) throw dbError(error);
    res.status(201).json({ ok: true });
  } catch (err) { send(res, err); }
}

// GET /api/admin-session: lets the admin panel confirm the signed-in account is an admin.
export function adminSession(req, res) {
  res.status(200).json({ email: req.user.email, admin: true });
}

// GET /api/admin-stats: counts for the admin dashboard.
const STAT_TABLES = {
  blog: ['blog_posts', 'published'], articles: ['blog_articles', 'published'],
  memberships: ['memberships', 'published'], caseRecords: ['case_records', 'published'], caseLaws: ['case_laws', 'published'],
  library: ['library_books', 'published'],
  certificates: ['certificates', 'published'], news: ['news_events_v2', 'published'],
  faqs: ['faqs', 'published'], portals: ['legal_portals', 'published'], reviews: ['reviews', 'published'],
  messages: ['messages', 'read'],
  lawyerProfiles: ['lawyer_profiles', 'status'],
};

async function count(table, filter) {
  let q = supabase.from(table).select('id', { count: 'exact', head: true });
  if (filter) q = filter(q);
  const { count: n, error } = await q;
  return error ? null : n;
}

export async function adminStats(req, res) {
  const out = {};
  await Promise.all(Object.entries(STAT_TABLES).map(async ([key, [table, col]]) => {
    const total = await count(table);
    let extra = null;
    if (col === 'published') extra = { published: await count(table, (q) => q.eq('published', true)) };
    if (col === 'read') extra = { unread: await count(table, (q) => q.eq('read', false)) };
    if (col === 'status' || key === 'reviews') extra = { ...extra, pending: await count(table, (q) => q.eq('status', 'pending')) };
    out[key] = { total, ...extra };
  }));
  res.status(200).json(out);
}
