import supabase from '../config/supabase.js';

// ── /api/elibrary (was api/elibrary.js) ─────────────────────────────────────
export async function listOrGetElibraryPost(req, res) {
  const { slug } = req.query;
  if (slug) {
    // Best-effort view counter. The old code chained .catch() onto the rpc
    // builder, which is not a full Promise, so the whole request failed.
    try { await supabase.rpc('increment_elib_views', { post_slug: slug }); } catch { /* ignore */ }
    const { data, error } = await supabase.from('elibrary_posts').select('*').eq('slug', slug).single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  const { data, error } = await supabase
    .from('elibrary_posts')
    .select('id,title,slug,category,excerpt,image_url,views,author,created_at')
    .eq('published', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

// ── /api/elibrary-comments (was api/elibrary-comments.js) ───────────────────
export async function listElibraryComments(req, res) {
  const { post_id } = req.query;
  if (!post_id) return res.status(400).json({ error: 'post_id required' });
  const { data, error } = await supabase.from('elibrary_comments').select('*').eq('post_id', post_id).order('created_at', { ascending: true });
  if (error) throw error;
  res.status(200).json(data);
}

export async function createElibraryComment(req, res) {
  const user = req.user;
  const { post_id, body } = req.body;
  if (!post_id || !body?.trim()) return res.status(400).json({ error: 'post_id and body required' });
  const { data, error } = await supabase.from('elibrary_comments')
    .insert({ post_id, body: body.trim(), user_id: user.id, user_email: user.email, user_name: user.email.split('@')[0] })
    .select().single();
  if (error) throw error;
  res.status(201).json(data);
}

// ── /api/proxy-pdf (was api/proxy-pdf.js) ───────────────────────────────────
const PDF_DOMAINS = ['lawyersofpakistan.com', 'pakistanlawsite.com', 'fia.gov.pk', 'fbr.gov.pk', 'secp.gov.pk'];

function isAllowedPdfUrl(raw) {
  // Tightened from a substring check: the host itself must be (a subdomain of)
  // an allowed domain, over http(s).
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  const host = u.hostname.toLowerCase();
  return PDF_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

export async function proxyPdf(req, res) {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'URL required' });

  let decoded;
  try { decoded = decodeURIComponent(url); } catch { decoded = url; }
  if (!isAllowedPdfUrl(decoded)) return res.status(403).json({ error: 'Domain not allowed' });

  const response = await fetch(decoded, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'application/pdf,application/octet-stream,*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      Referer: 'https://lawyersofpakistan.com/',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) return res.status(response.status).json({ error: `Source returned ${response.status}` });

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength < 100) return res.status(502).json({ error: 'Empty or invalid PDF received' });

  const filename = (decoded.split('/').pop() || 'document.pdf').replace(/["\r\n]/g, '');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(Buffer.from(buffer));
}
