import cors from 'cors';
import { env } from './env.js';

let originRegex = null;
if (env.corsOriginRegex) {
  try { originRegex = new RegExp(env.corsOriginRegex); }
  catch { console.warn('[cors] CORS_ORIGIN_REGEX is not a valid regular expression; ignoring it'); }
}

export function isAllowedOrigin(origin) {
  if (!origin) return true; // same-origin, curl, server-to-server, direct navigation
  const o = origin.replace(/\/$/, '');
  if (env.corsOrigins.includes(o)) return true;
  if (originRegex && originRegex.test(o)) return true;
  return false;
}

// The frontend authenticates with "Authorization: Bearer <token>" headers, not
// cookies, so credentials are not enabled. Unknown origins get no CORS headers.
export const corsMiddleware = cors({
  origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-migrate-secret'],
  credentials: false,
  maxAge: 86400,
  optionsSuccessStatus: 204,
});
