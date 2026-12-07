import supabase from '../config/supabase.js';

const DEFAULT_SETTINGS = {
  enabled: true,
  welcome_message: 'Hello! Welcome to R&A Law Firm. I am Advocate Noor, your virtual legal assistant. How can I assist you today?',
};

// ── /api/chatbot-settings (was api/chatbot-settings.js) ─────────────────────
export async function getChatbotSettings(req, res) {
  const { data, error } = await supabase.from('chatbot_settings').select('*').eq('id', 1).single();
  if (error) return res.status(200).json(DEFAULT_SETTINGS);
  res.status(200).json(data);
}

export async function updateChatbotSettings(req, res) {
  // The original only persisted "enabled" (welcome_message was read but not saved).
  const { enabled } = req.body;
  const { data, error } = await supabase.from('chatbot_settings')
    .update({ enabled, updated_at: new Date().toISOString() }).eq('id', 1).select().single();
  if (error) throw error;
  res.status(200).json(data);
}
