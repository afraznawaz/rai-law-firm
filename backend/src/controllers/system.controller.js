import crypto from 'node:crypto';
import supabase from '../config/supabase.js';
import { env } from '../config/env.js';

// ── /api/sitemap (was api/sitemap.js) ───────────────────────────────────────
export async function sitemap(req, res) {
  const now = new Date().toISOString();
  const { data: posts } = await supabase.from('blog_posts').select('slug, updated_at').eq('published', true).lte('published_at', now).order('updated_at', { ascending: false });
  const { data: articles } = await supabase.from('blog_articles').select('slug, updated_at').eq('published', true).lte('published_at', now).order('updated_at', { ascending: false });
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
  const articleUrls = (articles || []).map((p) => ({ url: `/articles/${p.slug}`, priority: '0.8', changefreq: 'monthly', lastmod: p.updated_at ? p.updated_at.split('T')[0] : today }));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...staticPages, ...blogUrls, ...articleUrls].map((p) => `  <url>\n    <loc>${baseUrl}${p.url}</loc>\n    <lastmod>${p.lastmod || today}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`).join('\n')}\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate');
  res.status(200).send(xml);
}

// ── /api/upload (admin) ─────────────────────────────────────────────────────
// multer (configured in the routes file) parses the multipart body; the first
// part that carries a filename is the file. Only images, videos and PDFs are
// accepted, and the stored name/extension come from the server, not the client.
const UPLOAD_TYPES = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov',
  'application/pdf': 'pdf',
};

export async function upload(req, res) {
  const file = (req.files || []).find((f) => f.originalname);
  if (!file) return res.status(400).json({ error: 'No file found' });
  const ext = UPLOAD_TYPES[file.mimetype];
  if (!ext) return res.status(415).json({ error: 'Only JPG, PNG, WebP, GIF or AVIF images, MP4/WebM/MOV videos and PDF files can be uploaded' });

  const folder = /^[a-z0-9-]{1,40}$/.test(String(req.query.folder || '')) ? req.query.folder : 'uploads';
  const objectPath = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  const { error } = await supabase.storage.from('media')
    .upload(objectPath, file.buffer, { contentType: file.mimetype, upsert: false });
  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(objectPath);
  res.status(200).json({ url: publicUrl, type: file.mimetype, name: file.originalname.slice(0, 200), size: file.size });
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
