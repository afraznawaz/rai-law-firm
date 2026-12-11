import supabase from '../config/supabase.js';

// ── /api/blog (was api/blog.js) ─────────────────────────────────────────────
export async function listOrGetBlogPost(req, res) {
  // ?admin=… is admin-only (routes file). Without it, drafts stay hidden,
  // including for single-post lookups by id or slug.
  const { id, slug, admin } = req.query;
  if (id || slug) {
    let one = supabase.from('blog_posts').select('*');
    one = id ? one.eq('id', id) : one.eq('slug', slug);
    if (!admin) one = one.eq('published', true);
    const { data, error } = await one.single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  let query = supabase.from('blog_posts').select('*').order('created_at', { ascending: false });
  if (!admin) query = query.eq('published', true);
  const { data, error } = await query;
  if (error) throw error;
  res.status(200).json(data);
}

export async function createBlogPost(req, res) {
  const { title, slug, category, excerpt, content, author, published, cover_image, video_url } = req.body;
  const { data, error } = await supabase.from('blog_posts')
    .insert({ title, slug, category, excerpt, content, author, published, cover_image: cover_image || null, video_url: video_url || null })
    .select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function updateBlogPost(req, res) {
  const { id, title, slug, category, excerpt, content, author, published, cover_image, video_url } = req.body;
  const { data, error } = await supabase.from('blog_posts')
    .update({ title, slug, category, excerpt, content, author, published, cover_image: cover_image || null, video_url: video_url || null, updated_at: new Date().toISOString() })
    .eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

export async function deleteBlogPost(req, res) {
  const { id } = req.body;
  const { error } = await supabase.from('blog_posts').delete().eq('id', id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}

// ── /api/blog-post (was api/blog-post.js) ───────────────────────────────────
export async function getPublishedBlogPostBySlug(req, res) {
  const { slug } = req.query;
  if (!slug) return res.status(400).json({ error: 'Slug required' });
  const { data, error } = await supabase.from('blog_posts').select('*').eq('slug', slug).eq('published', true).single();
  if (error || !data) return res.status(404).json({ error: 'Post not found' });
  res.status(200).json(data);
}

// ── /api/blog-articles (was api/blog-articles.js) ───────────────────────────
export async function listOrGetBlogArticle(req, res) {
  const { slug, id } = req.query;
  if (slug) {
    const { data, error } = await supabase.from('blog_articles').select('*').eq('slug', slug).eq('published', true).single();
    if (error) return res.status(404).json({ error: 'Not found' });
    await supabase.from('blog_articles').update({ views: (data.views || 0) + 1 }).eq('id', data.id);
    return res.status(200).json({ ...data, views: (data.views || 0) + 1 });
  }
  if (id) {
    const { data, error } = await supabase.from('blog_articles').select('*').eq('id', id).eq('published', true).single();
    if (error) throw error;
    return res.status(200).json(data);
  }
  const { data, error } = await supabase.from('blog_articles').select('*').eq('published', true).order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

// ── /api/article-views (was api/article-views.js) ───────────────────────────
export async function incrementArticleViews(req, res) {
  const { table, id } = req.body;
  const allowed = ['blog_posts', 'blog_articles'];
  if (!allowed.includes(table)) return res.status(400).json({ error: 'Invalid table' });
  const { data } = await supabase.from(table).select('views').eq('id', id).single();
  const newViews = (data?.views || 0) + 1;
  await supabase.from(table).update({ views: newViews }).eq('id', id);
  res.status(200).json({ views: newViews });
}
