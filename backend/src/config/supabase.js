import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

// Optional "wake up a paused Supabase project" hook (ported from api/_wake.js).
let restoreTriggered = false;
function triggerRestore() {
  if (restoreTriggered || !env.fullstackProjectRef || !env.fullstackRestoreUrl) return;
  restoreTriggered = true;
  fetch(env.fullstackRestoreUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project_ref: env.fullstackProjectRef }),
  }).catch(() => {});
  setTimeout(() => { restoreTriggered = false; }, 60000).unref();
}

const serverOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: {
    fetch: async (url, options) => {
      const res = await fetch(url, options);
      if (!res.ok && res.status >= 500) triggerRestore();
      return res;
    },
  },
};

// Placeholder values keep the server bootable (so /health works) when the
// variables are missing; requests then fail with a clear 500 instead of a crash.
const url = env.supabaseUrl || 'http://supabase-url-not-configured.invalid';
const key = env.supabaseServiceRoleKey || 'service-role-key-not-configured';

// Shared service-role client for database, storage and token verification.
// It must never hold a user session, so never call signIn/signUp on it.
const supabase = createClient(url, key, serverOptions);

// Fresh, throw-away client for signInWithPassword / signUp. On a long-running
// server, signing in on the shared client would make every later query run as
// that user instead of the service role.
export function createAuthClient() {
  return createClient(url, key, serverOptions);
}

export default supabase;
