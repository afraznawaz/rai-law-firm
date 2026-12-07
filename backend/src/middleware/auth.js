import supabase from '../config/supabase.js';
import { env } from '../config/env.js';

export function getBearerToken(req) {
  return req.headers.authorization?.replace('Bearer ', '') || '';
}

// Same check every original function did inline: a Supabase access token in
// "Authorization: Bearer <token>", validated with supabase.auth.getUser().
// Messages are configurable because a few endpoints used their own wording.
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

// Admin-only endpoints: a valid Supabase user whose email is in ADMIN_EMAILS.
// Previously any signed-in user (including registered lawyers) passed.
export function requireAdmin() {
  const userCheck = requireUser();
  return (req, res, next) => userCheck(req, res, (err) => {
    if (err) return next(err);
    const email = (req.user?.email || '').toLowerCase();
    if (!email || !env.adminEmails.includes(email)) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    next();
  });
}
