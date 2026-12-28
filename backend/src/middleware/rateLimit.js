// Small in-memory, fixed-window rate limiter keyed by client IP.
//
// The backend runs as a single long-lived Railway process, so an in-process
// Map is enough to stop brute force and spam from one address. If the service
// is ever scaled to several replicas, move this to a shared store (e.g. Redis).
// req.ip is the real client address because app.js sets 'trust proxy' to 1.

const buckets = new Set();

export function rateLimit({ name, windowMs, max, message = 'Too many requests. Please try again later.' }) {
  const hits = new Map(); // key -> { count, resetAt }
  buckets.add(hits);

  return (req, res, next) => {
    const now = Date.now();
    const key = `${name}:${req.ip || req.socket?.remoteAddress || 'unknown'}`;
    let entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count++;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.ceil((entry.resetAt - now) / 1000)));
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

// Sweep expired entries so the maps cannot grow without bound.
setInterval(() => {
  const now = Date.now();
  for (const hits of buckets) for (const [k, v] of hits) if (now > v.resetAt) hits.delete(k);
}, 5 * 60 * 1000).unref();

// Apply a limiter only to some HTTP methods of a route (e.g. POST only).
export const onlyFor = (methods, mw) => (req, res, next) =>
  (methods.includes(req.method) ? mw(req, res, next) : next());

// Shared limiters. Limits are per IP and generous enough for real visitors.
export const limiters = {
  // Contact form, messages, bookings, lawyer sign-up requests
  publicWrite: rateLimit({ name: 'public-write', windowMs: 15 * 60 * 1000, max: 20 }),
  // Lawyer login / registration (password guessing)
  auth: rateLimit({ name: 'auth', windowMs: 15 * 60 * 1000, max: 10, message: 'Too many attempts. Please wait 15 minutes and try again.' }),
  // Whether a signed-in account has a lawyer profile (needs a valid token, so nothing to guess)
  session: rateLimit({ name: 'session', windowMs: 15 * 60 * 1000, max: 100 }),
  // Chatbot (each call can cost AI provider credits)
  chat: rateLimit({ name: 'chat', windowMs: 60 * 1000, max: 15 }),
  chatHourly: rateLimit({ name: 'chat-hour', windowMs: 60 * 60 * 1000, max: 120 }),
  // View counters
  views: rateLimit({ name: 'views', windowMs: 60 * 1000, max: 60 }),
};
