import supabase from '../config/supabase.js';
import { check, BOOKING_STATUSES } from '../lib/validate.js';

const SLOT_TAKEN = 'This slot is already booked. Please choose another time.';

// ── /api/bookings (was api/bookings.js) ─────────────────────────────────────
export async function listBookings(req, res) {
  const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

export async function createBooking(req, res) {
  const { name, phone, email, case_type, preferred_date, preferred_time, message } = req.body;
  if (!name || !phone || !preferred_date || !preferred_time) {
    return res.status(400).json({ error: 'Name, phone, date and time are required' });
  }
  const invalid = check(req.body, {
    name: { max: 100 }, phone: { type: 'phone' }, email: { type: 'email' }, case_type: { max: 100 },
    preferred_date: { max: 10 }, preferred_time: { max: 20 }, message: { max: 2000 },
  });
  if (invalid) return res.status(400).json({ error: invalid });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(preferred_date))) return res.status(400).json({ error: 'Please choose a valid date' });
  const { data: existing } = await supabase.from('bookings')
    .select('id').eq('preferred_date', preferred_date).eq('preferred_time', preferred_time).eq('status', 'confirmed');
  if (existing && existing.length > 0) {
    return res.status(409).json({ error: SLOT_TAKEN });
  }
  const { data, error } = await supabase.from('bookings')
    .insert({ name, phone, email, case_type, preferred_date, preferred_time, message, status: 'confirmed' })
    .select().single();
  // Two requests for the same slot at once: the unique index rejects the second.
  if (error?.code === '23505') return res.status(409).json({ error: SLOT_TAKEN });
  if (error) throw error;
  res.status(201).json(data);
}

export async function updateBookingStatus(req, res) {
  const { id, status } = req.body;
  if (!BOOKING_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const { data, error } = await supabase.from('bookings').update({ status }).eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

export async function deleteBooking(req, res) {
  const { error } = await supabase.from('bookings').delete().eq('id', req.body.id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}

// ── /api/slots (was api/slots.js) ───────────────────────────────────────────
export async function listSlots(req, res) {
  const { data, error } = await supabase.from('time_slots').select('*').order('day').order('time_slot');
  if (error) return res.status(200).json([]);
  res.status(200).json(data);
}

export async function createSlot(req, res) {
  const { day, time_slot, is_available } = req.body;
  const { data, error } = await supabase.from('time_slots').insert({ day, time_slot, is_available }).select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function updateSlot(req, res) {
  const { id, is_available } = req.body;
  const { data, error } = await supabase.from('time_slots').update({ is_available }).eq('id', id).select().single();
  if (error) throw error;
  res.status(200).json(data);
}

export async function deleteSlot(req, res) {
  const { error } = await supabase.from('time_slots').delete().eq('id', req.body.id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}
