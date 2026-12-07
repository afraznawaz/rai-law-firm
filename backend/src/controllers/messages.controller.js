import supabase from '../config/supabase.js';

// ── /api/contact (was api/contact.js) ───────────────────────────────────────
export async function submitContact(req, res) {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !phone || !message) return res.status(400).json({ error: 'Name, phone and message are required' });
  const { data, error } = await supabase.from('messages').insert({ name, email, phone, subject, message }).select().single();
  if (error) throw error;
  res.status(201).json({ ok: true, id: data.id });
}

// ── /api/messages (was api/messages.js) ─────────────────────────────────────
export async function createMessage(req, res) {
  const { name, email, phone, subject, message } = req.body;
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
