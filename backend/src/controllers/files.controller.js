import supabase from '../config/supabase.js';
import { parseId } from '../lib/validate.js';
import { mediaKeyFromUrl } from '../lib/storage.js';
import { env } from '../config/env.js';

// Named PDF downloads and e-library counters. Files are in Supabase Storage.

const safeName = (name) => `${String(name || 'document').replace(/\.pdf$/i, '').replace(/[^\w\s.-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 80) || 'document'}.pdf`;

// Supabase Storage sends the file as a download when ?download=<name> is set.
// Only links to our own storage or website are followed, so this can't be used as an open redirect.
function downloadLink(url, name) {
  // PDFs that are part of the website: vercel.json sends them as a download with ?download=1.
  if (url.startsWith(`${env.siteUrl.replace(/\/$/, '')}/`) && /^[\w/.-]+\.pdf$/.test(new URL(url).pathname)) return `${url.split(/[?#]/)[0]}?download=1`;
  if (!mediaKeyFromUrl(url)) return null;
  return `${url.split('?')[0]}?download=${encodeURIComponent(safeName(name))}`;
}

// GET /api/file-download?url=<stored PDF link>&name=<file name>
export function fileDownload(req, res) {
  const link = downloadLink(String(req.query.url || ''), req.query.name);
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
  await supabase.from('library_books').update({ downloads: (book.downloads || 0) + 1 }).eq('id', id);
  res.setHeader('Cache-Control', 'no-store');
  // A link the admin pasted from elsewhere is opened as it is.
  res.redirect(302, downloadLink(book.file_url, book.title) || book.file_url);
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
