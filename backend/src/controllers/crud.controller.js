import supabase from '../config/supabase.js';

// Several of the old functions (cases, certificates, news, news-events) were
// the same "list published / admin list + insert / update / delete by id"
// pattern over different tables and columns. This builds those handlers.
export function crudHandlers(table, fields, { listAlwaysArray = false } = {}) {
  const pick = (body) => Object.fromEntries(fields.map((f) => [f, body[f]]));

  return {
    async list(req, res) {
      let query = supabase.from(table).select('*').order('created_at', { ascending: false });
      if (!req.query.admin) query = query.eq('published', true);
      const { data, error } = await query;
      if (error) throw error;
      res.status(200).json(listAlwaysArray ? (Array.isArray(data) ? data : []) : data);
    },
    async create(req, res) {
      const { data, error } = await supabase.from(table).insert(pick(req.body)).select().single();
      if (error) throw error;
      res.status(201).json(data);
    },
    async update(req, res) {
      const { data, error } = await supabase.from(table).update(pick(req.body)).eq('id', req.body.id).select().single();
      if (error) throw error;
      res.status(200).json(data);
    },
    async remove(req, res) {
      const { error } = await supabase.from(table).delete().eq('id', req.body.id);
      if (error) throw error;
      res.status(200).json({ ok: true });
    },
  };
}

export const cases = crudHandlers('cases', ['title', 'category', 'court', 'year', 'outcome', 'summary', 'published']);
export const certificates = crudHandlers('certificates', ['title', 'description', 'image_url', 'issued_by', 'issued_date', 'published']);
export const news = crudHandlers('news_events', ['title', 'description', 'image_url', 'event_date', 'category', 'published']);
export const newsEvents = crudHandlers(
  'news_events_v2',
  ['title', 'type', 'description', 'image_url', 'file_url', 'file_name', 'file_type', 'event_date', 'location', 'published'],
  { listAlwaysArray: true },
);

// ── /api/caselaws (was api/caselaws.js): no "published" filter, no update ───
export async function listCaseLaws(req, res) {
  const { data, error } = await supabase.from('case_laws').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  res.status(200).json(data);
}

export async function createCaseLaw(req, res) {
  const { title, court, citation, category, summary, file_url, year } = req.body;
  const { data, error } = await supabase.from('case_laws').insert({ title, court, citation, category, summary, file_url, year }).select().single();
  if (error) throw error;
  res.status(201).json(data);
}

export async function deleteCaseLaw(req, res) {
  const { error } = await supabase.from('case_laws').delete().eq('id', req.body.id);
  if (error) throw error;
  res.status(200).json({ ok: true });
}
