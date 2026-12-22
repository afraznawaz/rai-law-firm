import supabase from '../config/supabase.js';
import { env } from '../config/env.js';

export function getBearerToken(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

// Same check every original function did inline: a Supabase access token in
// "Authorization: Bearer <token>", validated with supabase.auth.getUser().
// Messages are configurable because a few endpoints used their own wording.
// Used by the lawyer dashboard, which stays on Supabase Auth.
export function requireUser({ missing = 'Unauthorized', invalid = 'Invalid token' } = {}) {
  return async (req, res, next) => {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ error: missing });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: invalid });
    req.user = data.user;
    next();
  };
}

export const isAdminEmail = (email) => !!email && env.adminEmails.includes(email.toLowerCase());

// True when this session was created by an OAuth sign-in (Google is the only
// OAuth provider enabled). Read from the token's "amr" claim, which Supabase
// signs; the token itself has already been verified by getUser() at this point.
function sessionUsedOAuth(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] || '', 'base64url').toString('utf8'));
    return Array.isArray(payload.amr) && payload.amr.some((m) => m?.method === 'oauth');
  } catch {
    return false;
  }
}
const hasGoogleIdentity = (user) => (user?.identities || []).some((i) => i.provider === 'google');

// Admin-only endpoints: a valid Supabase session (email/password or Google)
// whose email is in ADMIN_EMAILS and confirmed. With ADMIN_REQUIRE_GOOGLE=true
// only Google sign-in sessions are accepted.
export function requireAdmin() {
  return async (req, res, next) => {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    const { data, error } = await supabase.auth.getUser(token);
    const user = data?.user;
    if (error || !user) return res.status(401).json({ error: 'Invalid token' });
    if (!isAdminEmail(user.email) || !(user.email_confirmed_at || user.confirmed_at)) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    if (env.adminRequireGoogle && !(sessionUsedOAuth(token) && hasGoogleIdentity(user))) {
      return res.status(403).json({ error: 'Please sign in with Google' });
    }
    req.user = user;
    next();
  };
}
