// Central place for every environment variable the backend reads.
// Never log these values.

const list = (v) => (v || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,

  // Supabase (server-side only). NEXT_PUBLIC_SUPABASE_URL is accepted for
  // compatibility with the variable name used by the old Vercel functions.
  supabaseUrl: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',

  // Optional: auto-restore hook for a paused Supabase project (was api/_wake.js)
  fullstackProjectRef: process.env.FULLSTACK_PROJECT_REF || '',
  fullstackRestoreUrl: process.env.FULLSTACK_RESTORE_API_URL || '',

  // CORS
  corsOrigins: list(process.env.CORS_ORIGINS),
  corsOriginRegex: process.env.CORS_ORIGIN_REGEX || '',

  // Chatbot AI providers (optional; keyword fallback is used without them)
  googleApiKey: process.env.GOOGLE_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-flash-latest',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',

  // Google reviews sync (optional)
  googlePlaceId: process.env.GOOGLE_PLACE_ID || '',
  googlePlacesApiKey: process.env.GOOGLE_PLACES_API_KEY || '',

  // Public site URL used in the generated sitemap
  siteUrl: (process.env.SITE_URL || 'https://raiandassociates.com.pk').replace(/\/$/, ''),

  // Comma-separated emails allowed to use admin endpoints
  adminEmails: list(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase()),

  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB) || 25,

  // Firebase Authentication (admin Google sign-in). Optional: leave empty to
  // keep using only the Supabase email/password admin login.
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
  // Set to "false" once Google sign-in works, to turn off the older Supabase
  // email/password route into the admin endpoints.
  adminAllowSupabaseLogin: (process.env.ADMIN_ALLOW_SUPABASE_LOGIN || 'true').toLowerCase() !== 'false',
};

export function missingRequiredEnv() {
  const missing = [];
  if (!env.supabaseUrl) missing.push('SUPABASE_URL');
  if (!env.supabaseServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  return missing;
}
