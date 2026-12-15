import supabase from '../config/supabase.js';

// welcome_message null = the website's chat uses its built-in greeting.
const DEFAULT_SETTINGS = { enabled: true, welcome_message: null };

// ── /api/chatbot-settings (was api/chatbot-settings.js) ─────────────────────
export async function getChatbotSettings(req, res) {
  const { data, error } = await supabase.from('chatbot_settings').select('*').eq('id', 1).single();
  if (error) return res.status(200).json(DEFAULT_SETTINGS);
  res.status(200).json(data);
}

export async function updateChatbotSettings(req, res) {
  const { enabled, welcome_message } = req.body || {};
  const row = { id: 1, updated_at: new Date().toISOString() };
  if (enabled !== undefined) {
    if (typeof enabled !== 'boolean') return res.status(400).json({ error: 'Enabled must be true or false' });
    row.enabled = enabled;
  }
  if (welcome_message !== undefined) {
    const msg = String(welcome_message ?? '').trim();
    if (msg.length > 500) return res.status(400).json({ error: 'Welcome message must be 500 characters or fewer' });
    row.welcome_message = msg || null;
  }
  const { data, error } = await supabase.from('chatbot_settings')
    .upsert(row, { onConflict: 'id' }).select().single();
  if (error) throw error;
  res.status(200).json(data);
}
