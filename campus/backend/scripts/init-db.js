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

/**
 * Creates the database and applies schema.sql.
 * Run: npm run db:init
 */
async function main() {
  const schemaPath = path.resolve(__dirname, '../../database/schema.sql');
  if (!fs.existsSync(schemaPath)) {
    console.error(`Schema file not found: ${schemaPath}`);
    process.exit(1);
  }
  const sql = fs.readFileSync(schemaPath, 'utf8');

  // Connect without selecting a database so we can CREATE DATABASE.
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    serverPublicKey: process.env.DB_PUBLIC_KEY ? fs.readFileSync(process.env.DB_PUBLIC_KEY, "utf8") : undefined,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  console.log('Applying database schema...');
  await conn.query(sql);
  await conn.end();
  console.log('Database schema applied successfully.');
}

main().catch((err) => {
  console.error('Failed to initialize database:', err.message);
  process.exit(1);
});
