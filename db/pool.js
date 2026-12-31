import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

let sharedPool = null;

export function hasDatabaseUrl(env = process.env) {
  return typeof env.DATABASE_URL === 'string' && env.DATABASE_URL.trim().length > 0;
}

export function resolveSslConfig(connectionString, env = process.env) {
  const flag = String(env.DB_SSL || '').trim().toLowerCase();
  if (flag === 'false' || flag === '0' || flag === 'disable') {
    return undefined;
  }
  if (flag === 'true' || flag === '1' || flag === 'require') {
    return { rejectUnauthorized: false };
  }
  if (!connectionString) return undefined;

  const lower = connectionString.toLowerCase();
  if (
    lower.includes('sslmode=require') ||
    lower.includes('supabase.co') ||
    lower.includes('supabase.com') ||
    lower.includes('pooler.supabase.com') ||
    lower.includes('neon.tech')
  ) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

export function createPool(connectionString = process.env.DATABASE_URL, env = process.env) {
  if (!connectionString || !String(connectionString).trim()) {
    return null;
  }
  const cleanUrl = String(connectionString).trim();
  const max = Number.parseInt(env.DB_POOL_MAX || '10', 10);
  const idleTimeoutMillis = Number.parseInt(env.DB_IDLE_TIMEOUT_MS || '30000', 10);
  const connectionTimeoutMillis = Number.parseInt(env.DB_CONNECT_TIMEOUT_MS || '5000', 10);

  const pool = new Pool({
    connectionString: cleanUrl,
    ssl: resolveSslConfig(cleanUrl, env),
    max: Number.isFinite(max) && max > 0 ? max : 10,
    idleTimeoutMillis: Number.isFinite(idleTimeoutMillis) ? idleTimeoutMillis : 30000,
    connectionTimeoutMillis: Number.isFinite(connectionTimeoutMillis) ? connectionTimeoutMillis : 5000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err.message);
  });

  return pool;
}

export function getPool() {
  if (!sharedPool && hasDatabaseUrl()) {
    sharedPool = createPool(process.env.DATABASE_URL, process.env);
  }
  return sharedPool;
}

export async function closePool() {
  if (sharedPool) {
    const p = sharedPool;
    sharedPool = null;
    await p.end();
  }
}

export async function withTransaction(pool, work) {
  if (!pool || typeof pool.connect !== 'function') {
    throw new Error('PostgreSQL pool is not configured.');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Ignore rollback errors after failed connection/transaction
    }
    throw err;
  } finally {
    client.release();
  }
}
