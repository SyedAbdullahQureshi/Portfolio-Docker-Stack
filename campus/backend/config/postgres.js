import pg from 'pg';
import { readFile } from 'node:fs/promises';

const url = new URL(process.env.DATABASE_URL);
const local = url.searchParams.get('host')?.startsWith('/') && process.env.NODE_ENV === 'test';
url.searchParams.delete('sslmode');
url.searchParams.delete('channel_binding');
export const pool = new pg.Pool({
  connectionString: url.href, max: 5, idleTimeoutMillis: 15000,
  connectionTimeoutMillis: 10000, statement_timeout: 15000,
  ssl: local ? false : { rejectUnauthorized: true },
});
pool.on('error', err => console.error('PostgreSQL pool error', err.code));
await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));

// Models use positional placeholders. Values always travel separately.
function statement(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => '$' + ++index).replace(/\bLIKE\b/g, 'ILIKE');
}

export async function query(sql, params = []) {
  return (await pool.query(statement(sql), params)).rows;
}
export async function queryOne(sql, params = []) {
  return (await query(sql, params))[0];
}
export async function execute(sql, params = []) {
  const insert = /^\s*INSERT\b/i.test(sql);
  const result = await pool.query(statement(sql) + (insert ? ' RETURNING id' : ''), params);
  return { insertId: result.rows[0]?.id, affectedRows: result.rowCount };
}
