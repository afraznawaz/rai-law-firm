// Live updates for the public website (Server-Sent Events).
// Every open page keeps one GET /api/live connection. When an admin change to
// website content succeeds, the API sends "change" with the resource name and
// open pages re-read just that content. Nothing private is sent: only the name.
// Connections live in this process's memory (one backend instance on Railway).

const MAX_CLIENTS = 5000;
const MAX_PER_IP = 20;
const clients = new Set();
const perIp = new Map();

export function liveStream(req, res) {
  const ip = req.ip || 'unknown';
  if (clients.size >= MAX_CLIENTS || (perIp.get(ip) || 0) >= MAX_PER_IP) {
    return res.status(503).json({ error: 'Live updates are busy, please refresh later' });
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // no proxy buffering
  });
  res.write('retry: 3000\n\n');
  clients.add(res);
  perIp.set(ip, (perIp.get(ip) || 0) + 1);
  // Comments keep idle connections open through proxies.
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    clients.delete(res);
    const n = (perIp.get(ip) || 1) - 1;
    if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
  });
}

export function broadcast(resource) {
  const msg = `event: change\ndata: ${JSON.stringify({ resource })}\n\n`;
  for (const c of clients) c.write(msg);
}

// Website content that the admin can change, by API path (/api/<name>).
const LIVE_PATHS = new Set([
  'blog', 'blog-articles', 'caselaws', 'memberships', 'case-records', 'certificates', 'news-events',
  'faqs', 'legal-portals', 'reviews', 'google-reviews', 'chatbot-settings', 'lawyer-auth',
]);

// After a successful admin write (POST/PUT/DELETE with a 2xx answer) to one of
// those paths, tell open pages. Public writes (lawyer sign-up on /lawyer-auth)
// pass through here too but carry no admin user, so they are ignored.
export function notifyLiveChanges(req, res, next) {
  if (req.method === 'GET' || req.method === 'OPTIONS') return next();
  const name = req.path.replace(/^\/+|\/+$/g, '');
  if (!LIVE_PATHS.has(name)) return next();
  res.on('finish', () => {
    if (res.statusCode >= 200 && res.statusCode < 300 && req.user) broadcast(name);
  });
  next();
}
