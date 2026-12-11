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
// Only images and PDFs, recognised by the file's first bytes (not its name).
// SVG and HTML are refused: they can carry scripts. The stored Content-Type is
// set by us, not taken from the client.
const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
const isJpeg = (b) => startsWith(b, [0xff, 0xd8, 0xff]);
const isIsoBmff = (b, brands) => startsWith(b, ascii('ftyp'), 4) && brands.some((br) => startsWith(b, ascii(br), 8));
const ALLOWED_UPLOADS = {
  jpg: { mime: 'image/jpeg', magic: isJpeg },
  png: { mime: 'image/png', magic: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47]) },
  gif: { mime: 'image/gif', magic: (b) => startsWith(b, ascii('GIF8')) },
  webp: { mime: 'image/webp', magic: (b) => startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WEBP'), 8) },
  avif: { mime: 'image/avif', magic: (b) => isIsoBmff(b, ['avif', 'avis']) },
  pdf: { mime: 'application/pdf', magic: (b) => startsWith(b, ascii('%PDF')) },
};

// multer (configured in the routes file) parses the multipart body; like the
// original, the first part that carries a filename is the file.
export async function upload(req, res) {
  const file = (req.files || []).find((f) => f.originalname);
  if (!file) return res.status(400).json({ error: 'No file found' });

  // Trust the bytes, not the name: a PNG saved as .jpg still uploads, as .png.
  const detected = Object.entries(ALLOWED_UPLOADS).find(([, t]) => t.magic(file.buffer));
  if (!detected) {
    return res.status(400).json({ error: 'Only JPG, PNG, GIF, WebP, AVIF images or PDF files can be uploaded' });
  }
  const [ext, type] = detected;

  // Keep storage paths predictable: no "../", slashes or odd characters from
  // the query string or the uploaded file name.
  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const rawFolder = typeof req.query.folder === 'string' ? req.query.folder : '';
  const folder = /^[a-z0-9_-]{1,40}$/i.test(rawFolder) ? rawFolder : 'uploads';

  const { error } = await supabase.storage.from('media')
    .upload(`${folder}/${fileName}`, file.buffer, { contentType: type.mime, upsert: false });
  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(`${folder}/${fileName}`);
  res.status(200).json({ url: publicUrl });
}
