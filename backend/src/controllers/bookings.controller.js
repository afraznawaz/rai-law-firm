import supabase from '../config/supabase.js';
import { check, parseId, BOOKING_STATUSES } from '../lib/validate.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TIME_RE = /^(0?[1-9]|1[0-2]):[0-5]\d\s?(AM|PM)$|^([01]?\d|2[0-3]):[0-5]\d$/i;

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
  const { status } = req.body;
  const id = parseId(req.body.id);
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  if (!BOOKING_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const { data, error } = await supabase.from('bookings').update({ status }).eq('id', id).select().maybeSingle();
  if (error?.code === '23505') return res.status(409).json({ error: 'Another confirmed booking already holds this slot.' });
  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'Not found' });
  res.status(200).json(data);
}

export async function deleteBooking(req, res) {
  const id = parseId(req.body?.id);
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  const { data, error } = await supabase.from('bookings').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) return res.status(404).json({ error: 'Not found' });
  res.status(200).json({ ok: true });
}

// ── /api/slots (was api/slots.js) ───────────────────────────────────────────
// Minutes since midnight for "10:00 AM" or "14:30", for sorting.
function minutes(t) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(t).trim());
  if (!m) return 9999;
  let h = Number(m[1]) % (m[3] ? 12 : 24);
  if (m[3] && m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + Number(m[2]);
}

// GET /api/slots            every weekly slot (admin panel)
// GET /api/slots?date=Y-M-D  that day's times for the booking widget:
//                           [{ time, available }], booked or switched-off times unavailable
export async function listSlots(req, res) {
  const { date } = req.query;
  const { data, error } = await supabase.from('time_slots').select('*').order('day').order('time_slot');
  if (error) return res.status(200).json([]);
  const slots = [...data].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || minutes(a.time_slot) - minutes(b.time_slot));
  if (!date) return res.status(200).json(slots);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return res.status(400).json({ error: 'Invalid date' });
  const d = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return res.status(400).json({ error: 'Invalid date' });
  const day = DAYS[(d.getUTCDay() + 6) % 7];
  const { data: booked } = await supabase.from('bookings').select('preferred_time').eq('preferred_date', date).eq('status', 'confirmed');
  const taken = new Set((booked || []).map((b) => b.preferred_time));
  res.status(200).json(slots.filter((s) => s.day === day).map((s) => ({ time: s.time_slot, available: s.is_available && !taken.has(s.time_slot) })));
}

export async function createSlot(req, res) {
  const { day, is_available } = req.body;
  const time_slot = String(req.body.time_slot || '').trim().toUpperCase();
  if (!DAYS.includes(day)) return res.status(400).json({ error: 'Choose a day of the week' });
  if (!TIME_RE.test(time_slot)) return res.status(400).json({ error: 'Time must look like 10:00 AM' });
  const { data: dup } = await supabase.from('time_slots').select('id').eq('day', day).eq('time_slot', time_slot);
  if (dup?.length) return res.status(409).json({ error: `${day} ${time_slot} already exists` });
  const { data, error } = await supabase.from('time_slots').insert({ day, time_slot, is_available: is_available !== false }).select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function updateSlot(req, res) {
  const id = parseId(req.body.id);
  const { is_available } = req.body;
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  if (typeof is_available !== 'boolean') return res.status(400).json({ error: 'is_available must be true or false' });
  const { data, error } = await supabase.from('time_slots').update({ is_available }).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: 'Not found' });
  res.status(200).json(data);
}

export async function deleteSlot(req, res) {
  const id = parseId(req.body?.id);
  if (!id) return res.status(400).json({ error: 'A valid id is required' });
  const { error } = await supabase.from('time_slots').delete().eq('id', id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}
