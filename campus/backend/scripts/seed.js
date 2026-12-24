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
 * Loads seed.sql into the configured database.
 * Run: npm run db:seed
 */
async function main() {
  const seedPath = path.resolve(__dirname, '../../database/seed.sql');
  if (!fs.existsSync(seedPath)) {
    console.error(`Seed file not found: ${seedPath}`);
    process.exit(1);
  }
  const sql = fs.readFileSync(seedPath, 'utf8');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    serverPublicKey: process.env.DB_PUBLIC_KEY ? fs.readFileSync(process.env.DB_PUBLIC_KEY, "utf8") : undefined,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'campus_connect',
    multipleStatements: true,
  });

  console.log('Loading seed data...');
  await conn.query(sql);
  await conn.end();
  console.log('Seed data loaded successfully.');
}

main().catch((err) => {
  console.error('Failed to seed database:', err.message);
  process.exit(1);
});
