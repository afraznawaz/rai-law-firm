import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { parseId } from '../lib/validate.js';
import { r2Enabled, r2KeyFromUrl, r2DownloadUrl, r2Put } from '../lib/r2.js';

// Downloads, e-library counters and moving stored PDFs from Supabase to R2.

const supabaseMediaBase = () => `${env.supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/media/`;
const supabaseKey = (url) => {
  const base = supabaseMediaBase();
  if (typeof url !== 'string' || !url.startsWith(base)) return null;
  const key = decodeURIComponent(url.slice(base.length).split(/[?#]/)[0]);
  return /^[a-z0-9_-]{1,40}\/[\w.-]{1,120}$/i.test(key) ? key : null;
};

const safeName = (name) => `${String(name || 'document').replace(/\.pdf$/i, '').replace(/[^\w\s.-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 80) || 'document'}.pdf`;

// Only links to our own storage are followed, so this can't be used as an open redirect.
async function downloadLink(url, name) {
  const r2 = r2KeyFromUrl(url);
  if (r2 && r2Enabled()) return r2DownloadUrl(r2, safeName(name));
  if (supabaseKey(url)) return `${url.split('?')[0]}?download=${encodeURIComponent(safeName(name))}`;
  return null;
}

// GET /api/file-download?url=<stored PDF link>&name=<file name>
export async function fileDownload(req, res) {
  const link = await downloadLink(String(req.query.url || ''), req.query.name);
  if (!link) return res.status(400).json({ error: 'That file cannot be downloaded here' });
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, link);
}

// GET /api/library-download?id=N : counts the download and sends the PDF.
export async function libraryDownload(req, res) {
  const id = parseId(req.query.id);
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  const { data: book } = await supabase.from('library_books').select('id,title,file_url,downloads').eq('id', id).eq('published', true).maybeSingle();
  if (!book) return res.status(404).json({ error: 'Not found' });
  const link = await downloadLink(book.file_url, book.title);
  if (!link) return res.redirect(302, book.file_url); // a link the admin pasted from elsewhere
  await supabase.from('library_books').update({ downloads: (book.downloads || 0) + 1 }).eq('id', id);
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, link);
}

// POST /api/library-views { id } : +1 view when a book page is opened.
export async function libraryView(req, res) {
  const id = parseId(req.body?.id);
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  const { data } = await supabase.from('library_books').select('views').eq('id', id).eq('published', true).maybeSingle();
  if (!data) return res.status(404).json({ error: 'Not found' });
  const views = (data.views || 0) + 1;
  await supabase.from('library_books').update({ views }).eq('id', id);
  res.status(200).json({ views });
}

// Columns that may hold a file in Supabase Storage which should live in R2.
const MOVABLE = [['case_laws', ['file_url']], ['library_books', ['file_url', 'cover_url']]];

async function filesOnSupabase() {
  const out = [];
  for (const [table, cols] of MOVABLE) {
    const { data, error } = await supabase.from(table).select(['id', ...cols].join(','));
    if (error) continue; // table not created yet
    for (const row of data || []) for (const col of cols) if (supabaseKey(row[col])) out.push({ table, col, id: row.id, url: row[col] });
  }
  return out;
}

// GET /api/storage-status (admin)
export async function storageStatus(req, res) {
  const pending = await filesOnSupabase();
  res.status(200).json({ r2: r2Enabled(), publicUrl: r2Enabled() ? env.r2PublicUrl : null, onSupabase: pending.length });
}

// POST /api/storage-migrate (admin): copies up to 15 files per call from
// Supabase Storage to R2, points the rows at the new links, then deletes the
// Supabase copies. Call again while "remaining" is above 0.
export async function storageMigrate(req, res) {
  if (!r2Enabled()) return res.status(409).json({ error: 'Cloudflare R2 is not set up on the server yet' });
  const pending = await filesOnSupabase();
  const batch = pending.slice(0, 15);
  let moved = 0;
  const failed = [];
  for (const f of batch) {
    const key = supabaseKey(f.url);
    try {
      const { data: blob, error } = await supabase.storage.from('media').download(key);
      if (error || !blob) throw new Error(error?.message || 'download failed');
      const url = await r2Put(key, Buffer.from(await blob.arrayBuffer()), blob.type || 'application/pdf');
      const { error: upErr } = await supabase.from(f.table).update({ [f.col]: url }).eq('id', f.id);
      if (upErr) throw new Error(upErr.message);
      await supabase.storage.from('media').remove([key]);
      moved++;
    } catch (e) {
      failed.push({ table: f.table, id: f.id, error: String(e.message || e).slice(0, 200) });
    }
  }
  res.status(200).json({ moved, failed, remaining: pending.length - moved });
}
