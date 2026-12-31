import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { withTransaction } from '../../db/pool.js';
import { CommerceError, isDemoMode } from './commerce.js';
import { getSharedDemoAccountStore } from './demo-store.js';
import { extractRequestActorMeta, recordAuditLog } from './audit.js';
import {
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildCookieOptions,
  createCsrfToken,
  parseCookies,
  resolveSessionSecret,
  timingSafeEqualStrings,
} from '../middleware/security.js';

const scryptAsync = promisify(crypto.scrypt);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DUMMY_SCRYPT_HASH =
  'scrypt$000102030405060708090a0b0c0d0e0f$93e6c7b40292cb2f06a99ecdf0db95a8f6f2df9e7d6c5d198ea9fb6be34eb8b422a2a898cf0f2c0bc38d9f8c7a9614a441e8709b8aa5fb5d2911cb3bc7a40d39';

export async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new CommerceError(400, 'INVALID_PASSWORD', 'Password must be between 8 and 128 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt}$${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  const expectedBuf = Buffer.from(hexDigest, 'hex');
  const derived = await scryptAsync(password, salt, expectedBuf.length, { N: 16384, r: 8, p: 1 });
  const actualBuf = Buffer.from(derived);
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

function normalizeFullName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 120);
}

function formatPublicUser(row) {
  return {
    id: Number(row.id),
    email: row.email,
    fullName: row.full_name ?? row.fullName ?? '',
    role: row.role === 'admin' ? 'admin' : 'customer',
    createdAt: row.created_at ?? row.createdAt ?? null,
    lastLoginAt: row.last_login_at ?? row.lastLoginAt ?? null,
  };
}

function assertStorageAvailable(pool, env) {
  if (!pool && !isDemoMode(env)) {
    throw new CommerceError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'Customer accounts require a configured PostgreSQL DATABASE_URL when DEMO_MODE=false.'
    );
  }
}

async function createSessionRecord(executorOrNull, user, { ipAddress = '', userAgent = '', env = process.env, demoStore = null } = {}) {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  const csrfToken = createCsrfToken(String(user.id), resolveSessionSecret(env));
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  if (executorOrNull) {
    await executorOrNull.query(
      `INSERT INTO user_sessions (id, user_id, csrf_token, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [tokenHash, user.id, csrfToken, ipAddress, userAgent, expiresAt.toISOString()]
    );
  } else {
    const store = demoStore || getSharedDemoAccountStore();
    store.sessionsByHash.set(tokenHash, {
      id: tokenHash,
      userId: user.id,
      csrfToken,
      ipAddress,
      userAgent,
      expiresAt: expiresAt.toISOString(),
      revokedAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  return { rawToken, tokenHash, csrfToken, expiresAt };
}

export async function registerUser({
  pool,
  payload,
  req = null,
  env = process.env,
  demoStore = null,
} = {}) {
  assertStorageAvailable(pool, env);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new CommerceError(400, 'INVALID_BODY', 'Registration payload must be a JSON object.');
  }

  const email = normalizeEmail(payload.email);
  const fullName = normalizeFullName(payload.fullName ?? payload.name);
  const password = payload.password;

  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    throw new CommerceError(400, 'INVALID_EMAIL', 'Please enter a valid email address.');
  }
  const passwordHash = await hashPassword(password);
  const { ipAddress, userAgent } = extractRequestActorMeta(req);

  // Never trust client-supplied role — all public registrations are strictly 'customer'
  const role = 'customer';

  if (pool) {
    return withTransaction(pool, async (client) => {
      const existing = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
      if (existing.rowCount > 0) {
        throw new CommerceError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
      }

      const inserted = await client.query(
        `INSERT INTO users (email, full_name, password_hash, role, last_login_at)
         VALUES ($1, $2, $3, $4, NOW())
         RETURNING id, email, full_name, role, created_at, last_login_at`,
        [email, fullName, passwordHash, role]
      );
      const user = formatPublicUser(inserted.rows[0]);
      const session = await createSessionRecord(client, user, { ipAddress, userAgent, env });

      await recordAuditLog(client, {
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'user.registered',
        entityType: 'user',
        entityId: String(user.id),
        newState: { email: user.email, role: user.role },
        ipAddress,
        userAgent,
      });

      return { user, session };
    });
  }

  const store = demoStore || getSharedDemoAccountStore();
  if (store.usersByEmail.has(email)) {
    throw new CommerceError(409, 'EMAIL_EXISTS', 'An account with this email address already exists.');
  }

  const userRecord = {
    id: store.nextUserId++,
    email,
    fullName,
    passwordHash,
    role,
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
  };
  store.usersById.set(userRecord.id, userRecord);
  store.usersByEmail.set(email, userRecord);

  const user = formatPublicUser(userRecord);
  const session = await createSessionRecord(null, user, { ipAddress, userAgent, env, demoStore: store });
  await recordAuditLog(
    null,
    {
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'user.registered',
      entityType: 'user',
      entityId: String(user.id),
      newState: { email: user.email, role: user.role },
      ipAddress,
      userAgent,
    },
    { demoStore: store, env }
  );

  return { user, session };
}

export async function loginUser({
  pool,
  payload,
  req = null,
  env = process.env,
  demoStore = null,
} = {}) {
  assertStorageAvailable(pool, env);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new CommerceError(400, 'INVALID_BODY', 'Login payload must be a JSON object.');
  }

  const email = normalizeEmail(payload.email);
  const password = typeof payload.password === 'string' ? payload.password : '';
  if (!email || !password) {
    throw new CommerceError(400, 'INVALID_CREDENTIALS', 'Email and password are required.');
  }

  const { ipAddress, userAgent } = extractRequestActorMeta(req);

  if (pool) {
    return withTransaction(pool, async (client) => {
      const res = await client.query(
        `SELECT id, email, full_name, password_hash, role, created_at, last_login_at
         FROM users
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1`,
        [email]
      );

      const row = res.rows[0] || null;
      const valid = await verifyPassword(password, row ? row.password_hash : DUMMY_SCRYPT_HASH);
      if (!row || !valid) {
        throw new CommerceError(401, 'INVALID_CREDENTIALS', 'Invalid email address or password.');
      }

      const upd = await client.query(
        `UPDATE users
         SET last_login_at = NOW(), updated_at = NOW()
         WHERE id = $1
         RETURNING id, email, full_name, role, created_at, last_login_at`,
        [row.id]
      );
      const user = formatPublicUser(upd.rows[0]);
      const session = await createSessionRecord(client, user, { ipAddress, userAgent, env });

      await recordAuditLog(client, {
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'user.login',
        entityType: 'user',
        entityId: String(user.id),
        ipAddress,
        userAgent,
      });

      return { user, session };
    });
  }

  const store = demoStore || getSharedDemoAccountStore();
  const row = store.usersByEmail.get(email) || null;
  const valid = await verifyPassword(password, row ? row.passwordHash : DUMMY_SCRYPT_HASH);
  if (!row || !valid) {
    throw new CommerceError(401, 'INVALID_CREDENTIALS', 'Invalid email address or password.');
  }

  row.lastLoginAt = new Date().toISOString();
  const user = formatPublicUser(row);
  const session = await createSessionRecord(null, user, { ipAddress, userAgent, env, demoStore: store });

  await recordAuditLog(
    null,
    {
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'user.login',
      entityType: 'user',
      entityId: String(user.id),
      ipAddress,
      userAgent,
    },
    { demoStore: store, env }
  );

  return { user, session };
}

export async function resolveSessionFromToken({
  pool,
  rawToken,
  env = process.env,
  demoStore = null,
} = {}) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const tokenHash = hashSessionToken(rawToken);

  if (pool) {
    const res = await pool.query(
      `SELECT s.id AS session_id, s.csrf_token, s.expires_at, s.revoked_at,
              u.id AS user_id, u.email, u.full_name, u.role, u.created_at, u.last_login_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()
       LIMIT 1`,
      [tokenHash]
    );
    if (res.rowCount === 0) return null;
    const row = res.rows[0];
    return {
      user: formatPublicUser({
        id: row.user_id,
        email: row.email,
        full_name: row.full_name,
        role: row.role,
        created_at: row.created_at,
        last_login_at: row.last_login_at,
      }),
      session: {
        id: row.session_id,
        csrfToken: row.csrf_token,
        expiresAt: row.expires_at,
      },
    };
  }

  if (!isDemoMode(env)) return null;
  const store = demoStore || getSharedDemoAccountStore();
  const sess = store.sessionsByHash.get(tokenHash);
  if (!sess || sess.revokedAt || new Date(sess.expiresAt).getTime() <= Date.now()) {
    return null;
  }
  const userRow = store.usersById.get(sess.userId);
  if (!userRow) return null;

  return {
    user: formatPublicUser(userRow),
    session: {
      id: sess.id,
      csrfToken: sess.csrfToken,
      expiresAt: sess.expiresAt,
    },
  };
}

export async function revokeSession({
  pool,
  rawToken,
  req = null,
  user = null,
  env = process.env,
  demoStore = null,
} = {}) {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  const { ipAddress, userAgent } = extractRequestActorMeta(req);

  if (pool) {
    await pool.query(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE id = $1 AND revoked_at IS NULL`,
      [tokenHash]
    );
    if (user) {
      await recordAuditLog(pool, {
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'user.logout',
        entityType: 'user',
        entityId: String(user.id),
        ipAddress,
        userAgent,
      });
    }
    return;
  }

  if (isDemoMode(env)) {
    const store = demoStore || getSharedDemoAccountStore();
    const sess = store.sessionsByHash.get(tokenHash);
    if (sess) sess.revokedAt = new Date().toISOString();
    if (user) {
      await recordAuditLog(
        null,
        {
          actorUserId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          action: 'user.logout',
          entityType: 'user',
          entityId: String(user.id),
          ipAddress,
          userAgent,
        },
        { demoStore: store, env }
      );
    }
  }
}

export async function bootstrapAdminUser({
  pool,
  userId,
  secret = '',
  req = null,
  env = process.env,
  demoStore = null,
} = {}) {
  assertStorageAvailable(pool, env);
  if (!userId) {
    throw new CommerceError(401, 'UNAUTHORIZED', 'Authentication is required.');
  }

  const configuredSecret =
    typeof env?.ADMIN_BOOTSTRAP_SECRET === 'string' ? env.ADMIN_BOOTSTRAP_SECRET.trim() : '';
  const demoMode = isDemoMode(env);
  const { ipAddress, userAgent } = extractRequestActorMeta(req);

  if (configuredSecret) {
    if (!timingSafeEqualStrings(String(secret || ''), configuredSecret)) {
      throw new CommerceError(403, 'FORBIDDEN', 'Invalid admin bootstrap secret.');
    }
  } else if (!demoMode) {
    throw new CommerceError(
      403,
      'ADMIN_BOOTSTRAP_DISABLED',
      'ADMIN_BOOTSTRAP_SECRET must be configured when DEMO_MODE=false.'
    );
  }

  if (pool) {
    return withTransaction(pool, async (client) => {
      if (!configuredSecret) {
        const adminCountRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'admin'`);
        if ((adminCountRes.rows[0]?.cnt || 0) > 0) {
          throw new CommerceError(
            403,
            'ADMIN_ALREADY_EXISTS',
            'An administrator account already exists. Provide ADMIN_BOOTSTRAP_SECRET to promote additional admins.'
          );
        }
      }

      const prevRes = await client.query('SELECT id, email, role FROM users WHERE id = $1 LIMIT 1', [userId]);
      if (prevRes.rowCount === 0) {
        throw new CommerceError(404, 'USER_NOT_FOUND', 'User account not found.');
      }
      const prevRole = prevRes.rows[0].role;

      const upd = await client.query(
        `UPDATE users
         SET role = 'admin', updated_at = NOW()
         WHERE id = $1
         RETURNING id, email, full_name, role, created_at, last_login_at`,
        [userId]
      );
      const user = formatPublicUser(upd.rows[0]);

      await recordAuditLog(client, {
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: 'admin',
        action: 'user.admin_bootstrapped',
        entityType: 'user',
        entityId: String(user.id),
        previousState: { role: prevRole },
        newState: { role: 'admin' },
        ipAddress,
        userAgent,
      });

      return user;
    });
  }

  const store = demoStore || getSharedDemoAccountStore();
  if (!configuredSecret) {
    const hasAdmin = Array.from(store.usersById.values()).some((u) => u.role === 'admin');
    if (hasAdmin) {
      throw new CommerceError(
        403,
        'ADMIN_ALREADY_EXISTS',
        'An administrator account already exists in this preview session.'
      );
    }
  }

  const userRow = store.usersById.get(Number(userId));
  if (!userRow) {
    throw new CommerceError(404, 'USER_NOT_FOUND', 'User account not found.');
  }
  const prevRole = userRow.role;
  userRow.role = 'admin';
  const user = formatPublicUser(userRow);

  await recordAuditLog(
    null,
    {
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: 'admin',
      action: 'user.admin_bootstrapped',
      entityType: 'user',
      entityId: String(user.id),
      previousState: { role: prevRole },
      newState: { role: 'admin' },
      ipAddress,
      userAgent,
    },
    { demoStore: store, env }
  );

  return user;
}

export function setAuthCookies(req, res, session, { env = process.env } = {}) {
  const opts = buildCookieOptions(req, { env, maxAgeMs: SESSION_TTL_MS });
  res.cookie(SESSION_COOKIE_NAME, session.rawToken, opts);
  res.cookie(CSRF_COOKIE_NAME, session.csrfToken, opts);
}

export function clearAuthCookies(req, res, { env = process.env } = {}) {
  const opts = buildCookieOptions(req, { env, maxAgeMs: 0 });
  delete opts.maxAge;
  res.clearCookie(SESSION_COOKIE_NAME, opts);
  res.clearCookie(CSRF_COOKIE_NAME, opts);
}

export function createAuthMiddleware({ resolvePool, env = process.env, demoStore = null } = {}) {
  return async (req, _res, next) => {
    try {
      const cookies = parseCookies(req.headers.cookie);
      const rawToken = cookies[SESSION_COOKIE_NAME];
      req.rawSessionToken = rawToken || null;
      req.user = null;
      req.authSession = null;

      if (rawToken) {
        const resolved = await resolveSessionFromToken({
          pool: resolvePool(),
          rawToken,
          env,
          demoStore,
        });
        if (resolved) {
          req.user = resolved.user;
          req.authSession = resolved.session;
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAuth(req, _res, next) {
  if (!req.user) {
    next(new CommerceError(401, 'UNAUTHORIZED', 'Sign in is required to access this resource.'));
    return;
  }
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    next(new CommerceError(401, 'UNAUTHORIZED', 'Sign in is required.'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new CommerceError(403, 'FORBIDDEN', 'Administrator privileges are required for this action.'));
    return;
  }
  next();
}
