// 405 for any method a path does not support (matches the old functions).
export function methodNotAllowed(req, res) {
  res.status(405).json({ error: 'Method not allowed' });
}

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// The old functions answered every failure with 500 { error: err.message },
// which leaked database details. Client errors now get a 4xx with a safe message.
// Express 5 forwards rejected async handlers here automatically.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File too large' });
  if (res.headersSent) return;

  // Supabase Auth errors (sign-up: "User already registered", weak password…)
  // are meant for the user, so keep the message but use their 4xx status.
  if (err?.__isAuthError && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  // Common PostgREST / Postgres errors caused by the request, not the server.
  if (err?.code === 'PGRST116') return res.status(404).json({ error: 'Not found' });
  if (err?.code === '23505') return res.status(409).json({ error: 'Already exists' });
  if (err?.code === '22P02' || err?.code === '23502') return res.status(400).json({ error: 'Invalid input' });

  console.error(`[${req.method} ${req.path}]`, err?.code || '', err?.message || err);
  // Database and internal error messages can reveal table, column and
  // constraint names, so they are only returned in explicit development mode.
  const expose = process.env.NODE_ENV === 'development';
  res.status(500).json({ error: expose ? (err?.message || 'Internal server error') : 'Internal server error' });
}
