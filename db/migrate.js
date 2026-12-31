import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { closePool, getPool, hasDatabaseUrl } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export async function runMigrations(pool, migrationsDir = DEFAULT_MIGRATIONS_DIR) {
  if (!pool) {
    throw new Error('DATABASE_URL is not configured. Add DATABASE_URL to .env before running migrations.');
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort();

  const client = await pool.connect();
  const applied = [];

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename TEXT NOT NULL UNIQUE,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const existingRes = await client.query('SELECT filename FROM schema_migrations');
    const existing = new Set(existingRes.rows.map((r) => r.filename));

    for (const filename of files) {
      if (existing.has(filename)) continue;
      const sql = fs.readFileSync(path.join(migrationsDir, filename), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING', [
          filename,
        ]);
        await client.query('COMMIT');
        applied.push(filename);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    client.release();
  }

  return { totalFiles: files.length, applied };
}

const isDirectCli = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectCli) {
  if (!hasDatabaseUrl()) {
    console.error('Missing DATABASE_URL environment variable. Configure .env before migrating.');
    process.exit(1);
  }
  const pool = getPool();
  runMigrations(pool)
    .then((res) => {
      console.log(`Migrations complete. Applied ${res.applied.length} new file(s) out of ${res.totalFiles}.`);
    })
    .catch((err) => {
      console.error('Migration failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
