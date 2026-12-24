import fs from 'node:fs';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load environment variables from either the repo root or backend/ directory.
for (const p of [
  path.resolve(process.cwd(), 'backend', '.env'),
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../../.env'),
]) {
  dotenv.config({ path: p });
}

function poolConfig() {
  return {
    host: process.env.DB_HOST || 'localhost',
    serverPublicKey: process.env.DB_PUBLIC_KEY ? fs.readFileSync(process.env.DB_PUBLIC_KEY, "utf8") : undefined,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'campus_connect',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4_unicode_ci',
    dateStrings: false,
    timezone: 'Z',
  };
}

const postgres = process.env.DATABASE_URL ? await import('./postgres.js') : null;
export const pool = postgres ? postgres.pool : mysql.createPool(poolConfig());

/**
 * Execute a parameterized query. All queries in this app go through this helper
 * so that values are always bound as parameters — this is the primary SQL
 * injection defense (never interpolate user input into SQL strings).
 */
export async function query(sql, params = []) {
  if (postgres) return postgres.query(sql, params);
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Run a query and return the first row (or undefined). */
export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0];
}

/** Run an INSERT/UPDATE and return the affected row count + insertId. */
export async function execute(sql, params = []) {
  if (postgres) return postgres.execute(sql, params);
  const [result] = await pool.execute(sql, params);
  return result;
}

/**
 * Wrap a callback in a transaction, committing on success and rolling back on
 * error. Used for multi-step writes that must stay consistent.
 */
export async function withTransaction(fn) {
  if (postgres) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export function dbConfig() {
  return poolConfig();
}
