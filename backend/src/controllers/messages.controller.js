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
