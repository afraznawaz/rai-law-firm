import express from 'express';
import { corsMiddleware } from './config/cors.js';
import { missingRequiredEnv } from './config/env.js';
import apiRouter from './routes/index.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Railway's proxy

// Baseline security headers for a JSON API (no HTML is served from here).
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // Responses are JSON/XML/event streams: nothing in them may load or run anything.
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Strict-Transport-Security', 'max-age=63072000');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  next();
});

app.use(corsMiddleware);
// Answer every preflight. Disallowed origins get 204 with no CORS headers, so the browser blocks them.
app.options(/.*/, corsMiddleware, (req, res) => res.sendStatus(204));

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
// Handlers destructure req.body; Express 5 leaves it undefined without a body.
app.use((req, res, next) => { if (req.body === undefined) req.body = {}; next(); });

app.get('/', (req, res) => res.json({ name: 'rai-law-firm-backend', status: 'ok', health: '/health' }));
app.get('/health', (req, res) => {
  const missing = missingRequiredEnv();
  res.status(200).json({
    status: 'ok',
    uptime: Math.round(process.uptime()),
    supabaseConfigured: missing.length === 0,
    commit: (process.env.RAILWAY_GIT_COMMIT_SHA || 'local').slice(0, 7),
  });
});

app.use('/api', apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
