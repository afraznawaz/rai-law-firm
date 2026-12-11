import crypto from 'node:crypto';
import supabase from '../config/supabase.js';
import { env } from '../config/env.js';

// ── /api/sitemap (was api/sitemap.js) ───────────────────────────────────────
export async function sitemap(req, res) {
  const { data: posts } = await supabase.from('blog_posts').select('slug, updated_at').eq('published', true).order('updated_at', { ascending: false });
  const baseUrl = env.siteUrl;
  const today = new Date().toISOString().split('T')[0];
  const staticPages = [
    { url: '/', priority: '1.0', changefreq: 'weekly' },
    { url: '/#about', priority: '0.8', changefreq: 'monthly' },
    { url: '/#services', priority: '0.9', changefreq: 'monthly' },
    { url: '/#expert', priority: '0.8', changefreq: 'monthly' },
    { url: '/#blog', priority: '0.9', changefreq: 'daily' },
    { url: '/#reviews', priority: '0.7', changefreq: 'weekly' },
    { url: '/#contact', priority: '0.8', changefreq: 'monthly' },
  ];
  const blogUrls = (posts || []).map((p) => ({ url: `/blog/${p.slug}`, priority: '0.8', changefreq: 'monthly', lastmod: p.updated_at ? p.updated_at.split('T')[0] : today }));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...staticPages, ...blogUrls].map((p) => `  <url>\n    <loc>${baseUrl}${p.url}</loc>\n    <lastmod>${p.lastmod || today}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`).join('\n')}\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate');
  res.status(200).send(xml);
}

// ── /api/upload (was api/upload.js) ─────────────────────────────────────────
// multer (configured in the routes file) parses the multipart body; like the
// original, the first part that carries a filename is the file.
export async function upload(req, res) {
  const file = (req.files || []).find((f) => f.originalname);
  if (!file) return res.status(400).json({ error: 'No file found' });

  // Keep storage paths predictable: no "../", slashes or odd characters from
  // the query string or the uploaded file name.
  const ext = (file.originalname.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'bin';
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const rawFolder = typeof req.query.folder === 'string' ? req.query.folder : '';
  const folder = /^[a-z0-9_-]{1,40}$/i.test(rawFolder) ? rawFolder : 'uploads';

  const { error } = await supabase.storage.from('media')
    .upload(`${folder}/${fileName}`, file.buffer, { contentType: file.mimetype, upsert: true });
  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(`${folder}/${fileName}`);
  res.status(200).json({ url: publicUrl });
}

// ── /api/migrate (was api/migrate.js) ───────────────────────────────────────
function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export async function migrate(req, res) {
  const secret = req.headers['x-migrate-secret'];
  // The original compared against an env var that could be undefined, which
  // let a request with no header through when the key was missing.
  if (!env.supabaseServiceRoleKey || !secret || !safeEqual(secret, env.supabaseServiceRoleKey)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const queries = [
    'ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS cover_image text',
    'ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS video_url text',
  ];
  const results = [];
  for (const sql of queries) {
    try {
      const r = await fetch(`https://api.supabase.com/v1/projects/${env.fullstackProjectRef}/database/query`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.supabaseServiceRoleKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: sql }),
      });
      const d = await r.json();
      results.push({ sql, ok: r.ok, result: d });
    } catch (e) {
      results.push({ sql, ok: false, error: e.message });
    }
  }
  res.status(200).json({ results });
}
