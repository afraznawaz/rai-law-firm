import supabase from '../config/supabase.js';
import { env } from '../config/env.js';
import { firebaseEnabled, looksLikeFirebaseToken, verifyFirebaseToken } from '../config/firebase.js';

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

const isAdminEmail = (email) => !!email && env.adminEmails.includes(email.toLowerCase());

// Admin-only endpoints. Two ways in, both ending in the ADMIN_EMAILS check:
//  1. Firebase ID token from "Sign in with Google" (needs FIREBASE_PROJECT_ID).
//     Google has verified the address, so email_verified must be true.
//  2. Supabase access token from the email/password form, unless
//     ADMIN_ALLOW_SUPABASE_LOGIN=false.
export function requireAdmin() {
  return async (req, res, next) => {
    const token = getBearerToken(req);
    if (!token) return res.status(401).json({ error: 'Unauthorized' });

    if (looksLikeFirebaseToken(token)) {
      if (!firebaseEnabled()) return res.status(401).json({ error: 'Invalid token' });
      const fb = await verifyFirebaseToken(token);
      if (!fb) return res.status(401).json({ error: 'Invalid token' });
      if (!fb.email_verified || !isAdminEmail(fb.email)) {
        return res.status(403).json({ error: 'Admin access required' });
      }
      req.user = { id: fb.id, email: fb.email.toLowerCase(), provider: 'firebase' };
      return next();
    }

    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'Invalid token' });
    if (!env.adminAllowSupabaseLogin || !isAdminEmail(data.user.email)) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    req.user = data.user;
    next();
  };
}
