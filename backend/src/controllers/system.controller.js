import crypto from 'node:crypto';
import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { r2Enabled, r2Put } from '../lib/r2.js';

// ── /api/sitemap (was api/sitemap.js) ───────────────────────────────────────
export async function sitemap(req, res) {
  const now = new Date().toISOString();
  const { data: posts } = await supabase.from('blog_posts').select('slug, updated_at').eq('published', true).lte('published_at', now).order('updated_at', { ascending: false });
  const { data: articles } = await supabase.from('blog_articles').select('slug, updated_at').eq('published', true).lte('published_at', now).order('updated_at', { ascending: false });
  const { data: caseLaws } = await supabase.from('case_laws').select('slug, updated_at').eq('published', true).not('slug', 'is', null).order('updated_at', { ascending: false });
  const { data: books } = await supabase.from('library_books').select('slug, updated_at').eq('published', true).not('slug', 'is', null).order('updated_at', { ascending: false });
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
    { url: '/case-law', priority: '0.8', changefreq: 'weekly' },
    { url: '/e-library', priority: '0.8', changefreq: 'weekly' },
  ];
  const blogUrls = (posts || []).map((p) => ({ url: `/blog/${p.slug}`, priority: '0.8', changefreq: 'monthly', lastmod: p.updated_at ? p.updated_at.split('T')[0] : today }));
  const articleUrls = (articles || []).map((p) => ({ url: `/articles/${p.slug}`, priority: '0.8', changefreq: 'monthly', lastmod: p.updated_at ? p.updated_at.split('T')[0] : today }));
  const caseLawUrls = (caseLaws || []).map((p) => ({ url: `/case-law/${p.slug}`, priority: '0.7', changefreq: 'yearly', lastmod: p.updated_at ? p.updated_at.split('T')[0] : today }));
  const bookUrls = (books || []).map((p) => ({ url: `/e-library/${p.slug}`, priority: '0.7', changefreq: 'yearly', lastmod: p.updated_at ? p.updated_at.split('T')[0] : today }));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...staticPages, ...blogUrls, ...articleUrls, ...caseLawUrls, ...bookUrls].map((p) => `  <url>\n    <loc>${baseUrl}${p.url}</loc>\n    <lastmod>${p.lastmod || today}</lastmod>\n    <changefreq>${p.changefreq}</changefreq>\n    <priority>${p.priority}</priority>\n  </url>`).join('\n')}\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate');
  res.status(200).send(xml);
}

// ── /api/upload (admin) ─────────────────────────────────────────────────────
// Images, videos and PDFs only, recognised by the file's first bytes (not its
// name or the browser's claimed type). SVG and HTML are refused: they can carry
// scripts. The stored name, extension and Content-Type are set by the server.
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
  mov: { mime: 'video/quicktime', magic: (b) => isIsoBmff(b, ['qt  ']) },
  mp4: { mime: 'video/mp4', magic: (b) => startsWith(b, ascii('ftyp'), 4) && !isIsoBmff(b, ['avif', 'avis', 'qt  ', 'heic', 'heix', 'mif1']) },
  webm: { mime: 'video/webm', magic: (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]) },
};

// multer (configured in the routes file) parses the multipart body; the first
// part that carries a filename is the file.
export async function upload(req, res) {
  const file = (req.files || []).find((f) => f.originalname);
  if (!file) return res.status(400).json({ error: 'No file found' });

  const detected = Object.entries(ALLOWED_UPLOADS).find(([, t]) => t.magic(file.buffer));
  if (!detected) {
    return res.status(415).json({ error: 'Only JPG, PNG, WebP, GIF or AVIF images, MP4/WebM/MOV videos and PDF files can be uploaded' });
  }
  const [ext, type] = detected;
  const maxMb = ext === 'pdf' ? env.pdfMaxMb : env.uploadMaxMb;
  if (file.size > maxMb * 1024 * 1024) return res.status(413).json({ error: `File is larger than ${maxMb} MB` });

  // Predictable storage paths: no "../", slashes or odd characters.
  const rawFolder = typeof req.query.folder === 'string' ? req.query.folder : '';
  const folder = /^[a-z0-9_-]{1,40}$/i.test(rawFolder) ? rawFolder : 'uploads';
  const objectPath = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  const meta = { type: type.mime, name: file.originalname.slice(0, 200), size: file.size };

  // PDFs and e-library files go to Cloudflare R2 when it is set up (free downloads).
  if (r2Enabled() && (ext === 'pdf' || folder.startsWith('library'))) {
    const url = await r2Put(objectPath, file.buffer, type.mime);
    return res.status(200).json({ url, ...meta, storage: 'r2' });
  }

  const { error } = await supabase.storage.from('media')
    .upload(objectPath, file.buffer, { contentType: type.mime, upsert: false });
  if (error) throw error;

  const { data: { publicUrl } } = supabase.storage.from('media').getPublicUrl(objectPath);
  res.status(200).json({ url: publicUrl, ...meta, storage: 'supabase' });
}
