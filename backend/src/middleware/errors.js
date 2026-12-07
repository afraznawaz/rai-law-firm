// 405 for any method a path does not support (matches the old functions).
export function methodNotAllowed(req, res) {
  res.status(405).json({ error: 'Method not allowed' });
}

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// The old functions answered every failure with 500 { error: err.message }.
// Express 5 forwards rejected async handlers here automatically.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large' });
  console.error(`[${req.method} ${req.path}]`, err?.message || err);
  if (res.headersSent) return;
  res.status(500).json({ error: err?.message || 'Internal server error' });
}
