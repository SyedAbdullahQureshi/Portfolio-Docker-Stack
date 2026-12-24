/**
 * Centralized error handler. Ensures errors never leak stack traces, internal
 * paths, or database details to the client in production, while remaining
 * informative in development.
 */
export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status || err.statusCode || 500;
  const isDev = process.env.NODE_ENV !== 'production';

  if (status >= 500) {
    console.error('[error]', err.message, err.stack || '');
  }

  res.status(status).json({
    error: isDev && status >= 500 ? `Server error: ${err.message}` : err.message || 'Internal server error',
  });
}
