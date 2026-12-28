import supabase from '../config/supabase.js';
import { check } from '../lib/validate.js';

const MESSAGE_RULES = { name: { required: true, max: 100 }, email: { type: 'email' }, phone: { required: true, type: 'phone' }, subject: { max: 200 }, message: { required: true, max: 5000 } };

// ── /api/contact (was api/contact.js) ───────────────────────────────────────
export async function submitContact(req, res) {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !phone || !message) return res.status(400).json({ error: 'Name, phone and message are required' });
  const invalid = check(req.body, MESSAGE_RULES);
  if (invalid) return res.status(400).json({ error: invalid });
  const { data, error } = await supabase.from('messages').insert({ name, email, phone, subject, message }).select().single();
  if (error) throw error;
  res.status(201).json({ ok: true, id: data.id });
}

// ── /api/messages (was api/messages.js) ─────────────────────────────────────
export async function createMessage(req, res) {
  const { name, email, phone, subject, message } = req.body;
  const invalid = check(req.body, { ...MESSAGE_RULES, name: { max: 100 }, phone: { type: 'phone' }, message: { max: 5000 } });
  if (invalid) return res.status(400).json({ error: invalid });
  const { data, error } = await supabase.from('messages').insert({ name, email, phone, subject, message }).select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function listMessages(req, res) {
  const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

export async function markMessageRead(req, res) {
  const { id, read } = req.body;
  const { data, error } = await supabase.from('messages').update({ read }).eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

export async function deleteMessage(req, res) {
  const { error } = await supabase.from('messages').delete().eq('id', req.body.id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}

// ── /api/comments (admin): comments under blog posts and legal articles ─────
// Visitors read and add them straight through Supabase; only an admin can remove one.
export async function listComments(req, res) {
  const { data, error } = await supabase.from('article_comments')
    .select('id,article_id,article_type,user_name,comment,created_at')
    .order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  const comments = data || [];
  const titles = {};
  await Promise.all([['blog_post', 'blog_posts', '/blog/'], ['blog_article', 'blog_articles', '/articles/']].map(async ([type, table, path]) => {
    const ids = [...new Set(comments.filter((c) => c.article_type === type).map((c) => c.article_id))];
    if (!ids.length) return;
    const { data: rows, error: e } = await supabase.from(table).select('id,title,slug').in('id', ids);
    if (e) throw e;
    (rows || []).forEach((r) => { titles[`${type}-${r.id}`] = { article_title: r.title, article_path: path + r.slug }; });
  }));
  res.status(200).json(comments.map((c) => ({ ...c, ...titles[`${c.article_type}-${c.article_id}`] })));
}

export async function deleteComment(req, res) {
  const id = Number(req.body?.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'A valid id is required' });
  const { error } = await supabase.from('article_comments').delete().eq('id', id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}
