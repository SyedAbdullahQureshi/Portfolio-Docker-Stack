import { randomBytes } from 'node:crypto';
import session from 'express-session';
import pgSession from 'connect-pg-simple';
import mysqlSession from 'express-mysql-session';
import { pool } from './db.js';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const p of [
  path.resolve(process.cwd(), 'backend', '.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
]) {
  dotenv.config({ path: p });
}

const secret = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === 'production' &&
    (!secret || secret.trim().length < 32 || secret.startsWith('replace_with_'))) {
  throw new Error('Configure a private SESSION_SECRET before production startup.');
}

const MySQLStore = mysqlSession(session);
const PgStore = pgSession(session);
export const sessionStore = process.env.DATABASE_URL
  ? new PgStore({ pool, createTableIfMissing: true, pruneSessionInterval: 3600 })
  : new MySQLStore({ endConnectionOnClose: false }, pool);
if (!process.env.DATABASE_URL) await sessionStore.onReady();

export const sessionMiddleware = session({
  store: sessionStore,
  name: 'connect.sid',
  secret: secret || randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24, // 1 day
  },
});
