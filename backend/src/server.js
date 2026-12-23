import app from './app.js';
import { env, missingRequiredEnv } from './config/env.js';
import { startGoogleReviewsAutoSync } from './controllers/reviews.controller.js';

const missing = missingRequiredEnv();
if (missing.length) {
  console.warn(`[startup] Missing environment variables: ${missing.join(', ')}. Database endpoints will fail until they are set.`);
}
if (!env.adminEmails.length) {
  console.warn('[startup] ADMIN_EMAILS is empty: every admin endpoint will answer 403.');
}
console.log(`[startup] Admin API accepts: ${env.adminRequireGoogle ? 'Google sign-in only' : 'Google sign-in and email/password'}`);
if (!env.corsOrigins.length && !env.corsOriginRegex) {
  console.warn('[startup] CORS_ORIGINS is empty: browsers on other domains (the Vercel frontend) will be blocked.');
}

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`[startup] API listening on 0.0.0.0:${env.port} (${env.nodeEnv})`);
  startGoogleReviewsAutoSync();
});

const shutdown = (signal) => {
  console.log(`[shutdown] ${signal} received, closing server`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
