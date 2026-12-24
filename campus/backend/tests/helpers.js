import mysql from 'mysql2/promise';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const p of [
  path.resolve(process.cwd(), 'backend', '.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
]) {
  dotenv.config({ path: p });
}

const prefix = process.env.TEST_DB_NAME || 'campus_connect_test';
if (!/^[a-zA-Z0-9_]{1,40}_test$/.test(prefix)) throw new Error('Use a dedicated *_test database');
export const TEST_DB = prefix + '_' + process.pid;

// Point the app's DB pool at the test database BEFORE the app is imported.
process.env.DB_NAME = TEST_DB;

export const DB_BASE = {
  host: process.env.DB_HOST || 'localhost',
    serverPublicKey: process.env.DB_PUBLIC_KEY ? fs.readFileSync(process.env.DB_PUBLIC_KEY, "utf8") : undefined,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
};

let dbAvailable = false;

/** Probe the database once and initialize the test schema + seed data. */
export async function ensureTestDatabase() {
  if (dbAvailable) return true;
  try {
    // Create the test database if it does not exist.
    const conn = await mysql.createConnection({ ...DB_BASE, multipleStatements: true });
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${TEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);

    const schemaPath = path.resolve(__dirname, '../../database/schema.sql');
    const seedPath = path.resolve(__dirname, '../../database/seed.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    const seed = fs.readFileSync(seedPath, 'utf8');

    await conn.query(schema.replaceAll('campus_connect', TEST_DB));
    await conn.query(seed.replaceAll('USE campus_connect;', 'USE ' + TEST_DB + ';'));
    await conn.end();
    dbAvailable = true;
    return true;
  } catch (err) {
    if (process.env.REQUIRE_MYSQL) throw err;
    console.warn('[test] MySQL not available (' + err.message + '). Tests will be skipped.');
    return false;
  }
}

export function isDbAvailable() { return dbAvailable; }

/**
 * Build the Express app with the test DB environment, and return a supertest
 * agent. Handles CSRF by reading the csrf_token cookie and attaching it to
 * state-changing requests.
 */
export async function createTestAgent() {
  const { default: createApp } = await import('../app.js');
  const { default: request } = await import('supertest');
  const app = createApp();
  const agent = request.agent(app);

  // A helper that performs a request and injects the CSRF header.
  const call = (method, url, body) => new Promise((resolve, reject) => {
    const req = agent[method](url);
    const cookie = agent.jar.getCookies ? agent.jar.getCookies({domain: '127.0.0.1', path: '/'}) : [];
    const csrf = cookie.find((c) => c.name === 'csrf_token');
    if (csrf && method !== 'get') req.set('X-CSRF-Token', csrf.value);
    if (body) req.send(body);
    req.end((err, res) => (err ? reject(err) : resolve(res)));
  });

  // Returns the current CSRF token so tests can build raw multipart requests.
  const csrf = () => {
    const cookie = agent.jar.getCookies ? agent.jar.getCookies({domain: '127.0.0.1', path: '/'}) : [];
    const c = cookie.find((x) => x.name === 'csrf_token');
    return c ? c.value : null;
  };

  await call('get', '/api/auth/me');
  return { agent, app, call, csrf };
}

export const SEED = {
  admin: { email: 'admin@campus.edu', password: 'Admin123!' },
  faculty: { email: 'faculty@campus.edu', password: 'Faculty123!' },
  student: { email: 'student@campus.edu', password: 'Student123!' },
};

/** Log in a seeded user and return a request helper bound to that session. */
export async function loginAs(agent, call, user) {
  // Warm-up: perform a safe GET so the CSRF cookie is set before any
  // state-changing request (login) is made.
  await call('get', '/api/auth/me');
  const res = await call('post', '/api/auth/login', { email: user.email, password: user.password });
  if (!res.ok) throw new Error('Login failed for ' + user.email + ': ' + res.body.error);
  return res;
}

export async function closeTestPool() {
  if (dbAvailable) {
    const { pool } = await import('../config/db.js');
    const { sessionStore } = await import('../config/session.js');
    await sessionStore.close();
    await pool.end();
  }
}
