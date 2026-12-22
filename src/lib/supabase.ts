// Supabase client for sign-in (admin and lawyers) and article comments.
// The URL and public (anon/publishable) key come from the build's VITE_SUPABASE_* settings only.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('[supabase] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not set: sign-in will not work.');
}

// A placeholder keeps the app loading (sign-in then fails with a clear error) when the settings are missing.
const supabase = createClient(supabaseUrl || 'https://not-configured.supabase.co', supabaseAnonKey || 'not-configured');
export { supabase };
export default supabase;
