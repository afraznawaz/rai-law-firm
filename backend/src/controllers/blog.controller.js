import supabase from '../config/supabase.js';
import { parseId } from '../lib/validate.js';

// List / create / update / delete for /api/blog and /api/blog-articles live in
// cms.controller.js. These two endpoints are kept for existing links.

// ── /api/blog-post?slug= : one published (and not scheduled) blog post ─────
export async function getPublishedBlogPostBySlug(req, res) {
  const { slug } = req.query;
  if (!slug) return res.status(400).json({ error: 'Slug required' });
  const { data, error } = await supabase.from('blog_posts').select('*')
    .eq('slug', String(slug)).eq('published', true).lte('published_at', new Date().toISOString())
    .maybeSingle();
  if (error || !data) return res.status(404).json({ error: 'Post not found' });
  res.status(200).json(data);
}

// ── /api/article-views : +1 view on a published blog post or legal article ──
export async function incrementArticleViews(req, res) {
  const { table } = req.body;
  const id = parseId(req.body.id);
  const allowed = ['blog_posts', 'blog_articles'];
  if (!allowed.includes(table) || !id) return res.status(400).json({ error: 'Invalid table or id' });
  const { data } = await supabase.from(table).select('views').eq('id', id).eq('published', true).maybeSingle();
  if (!data) return res.status(404).json({ error: 'Not found' });
  const newViews = (data.views || 0) + 1;
  await supabase.from(table).update({ views: newViews }).eq('id', id);
  res.status(200).json({ views: newViews });
}
