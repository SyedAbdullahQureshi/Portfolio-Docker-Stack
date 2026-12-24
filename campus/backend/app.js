import express from 'express';
import { pool } from './config/db.js';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { sessionMiddleware } from './config/session.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { ensureToken, csrfProtection } from './middleware/csrf.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  // Only enable when the sole external ingress is the trusted TLS gateway.
  if (process.env.TRUST_SINGLE_PROXY === '1') app.set('trust proxy', 1);

  app.get('/readyz', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      if (process.env.DATABASE_URL) await pool.query('SELECT 1 FROM users LIMIT 1');
      else await pool.query({ sql: 'SELECT 1 FROM users LIMIT 1', timeout: 2000 });
      res.json({ ready: true });
    } catch {
      res.status(503).json({ ready: false });
    }
  });

  // --- Security & parsing middleware ---
  app.use(helmet({ contentSecurityPolicy: false })); // CSP disabled for static SPA; headers still applied
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // CORS: restrict to configured origins, allow credentials for the session.
  const origins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.use(cors({ origin: origins.length ? origins : false, credentials: true }));

  // Session + CSRF cookie (double-submit pattern).
  app.use(sessionMiddleware);
  app.use(ensureToken);

  // Global rate limit for the API.
  app.use('/api', apiLimiter);

  // --- API routes ---
  // CSRF protection applies to all state-changing API requests.
  app.use('/api', csrfProtection);
  app.use('/api', routes);

  // --- Serve the frontend (static SPA) ---
  const frontendDir = path.resolve(__dirname, '../frontend');
  app.use(express.static(frontendDir));

  // Any non-API, non-file GET falls back to the landing page.
  app.get(/^\/(?!api\/).*/, (req, res, next) => {
    res.sendFile(path.join(frontendDir, 'index.html'), (err) => {
      if (err) next(err);
    });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

export default createApp;
