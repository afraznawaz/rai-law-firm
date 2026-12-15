// Verifies that every endpoint the site uses is registered.
// (The e-library endpoints elibrary, elibrary-comments and proxy-pdf were removed on purpose.)
// Usage: npm run check
import router from '../routes/index.js';

const EXPECTED = [
  'admin-session', 'admin-stats', 'article-views', 'blog-articles', 'blog-post', 'blog', 'bookings', 'case-records', 'caselaws', 'cases',
  'certificates', 'chat', 'chatbot-settings', 'contact', 'faqs', 'legal-portals',
  'google-reviews', 'lawyer-auth', 'lawyer-dashboard', 'lawyers', 'live', 'memberships', 'messages',
  'news-events', 'news', 'reviews', 'sitemap', 'slots', 'upload',
];

const registered = new Map();
for (const layer of router.stack) {
  if (!layer.route) continue;
  const methods = Object.keys(layer.route.methods).filter((m) => m !== '_all').map((m) => m.toUpperCase());
  registered.set(layer.route.path, methods);
}

let missing = 0;
for (const name of EXPECTED) {
  const methods = registered.get(`/${name}`);
  if (!methods) { missing++; console.log(`MISSING  /api/${name}`); }
  else console.log(`ok       /api/${name.padEnd(18)} ${methods.join(', ')}`);
}
console.log(`\n${EXPECTED.length - missing}/${EXPECTED.length} endpoints registered.`);
process.exit(missing ? 1 : 0);
