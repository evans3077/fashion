import { isDemoMode } from './commerce.js';
import { getSharedDemoAccountStore } from './demo-store.js';

function sanitizeMetadata(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  try {
    return JSON.parse(JSON.stringify(input));
  } catch {
    return {};
  }
}

export function extractRequestActorMeta(req) {
  if (!req) {
    return { ipAddress: '', userAgent: '' };
  }
  const forwardedFor = typeof req.get === 'function' ? req.get('x-forwarded-for') : '';
  const ip =
    (forwardedFor && forwardedFor.split(',')[0].trim()) ||
    req.ip ||
    req.socket?.remoteAddress ||
    '';
  const userAgent = typeof req.get === 'function' ? req.get('user-agent') || '' : '';
  return {
    ipAddress: String(ip).slice(0, 128),
    userAgent: String(userAgent).slice(0, 512),
  };
}

export async function recordAuditLog(
  executor,
  entry = {},
  { demoStore = null, env = process.env } = {}
) {
  const actorUserId = Number.isSafeInteger(Number(entry.actorUserId))
    ? Number(entry.actorUserId)
    : null;
  const actorEmail = typeof entry.actorEmail === 'string' ? entry.actorEmail.slice(0, 254) : '';
  const actorRole = typeof entry.actorRole === 'string' ? entry.actorRole.slice(0, 32) : 'system';
  const action = String(entry.action || 'unknown.action').slice(0, 120);
  const entityType = String(entry.entityType || 'system').slice(0, 80);
  const entityId = String(entry.entityId ?? '').slice(0, 160);
  const previousState = entry.previousState ?? null;
  const newState = entry.newState ?? null;
  const ipAddress = typeof entry.ipAddress === 'string' ? entry.ipAddress.slice(0, 128) : '';
  const userAgent = typeof entry.userAgent === 'string' ? entry.userAgent.slice(0, 512) : '';
  const metadata = sanitizeMetadata(entry.metadata);

  if (executor && typeof executor.query === 'function') {
    const res = await executor.query(
      `INSERT INTO audit_logs (
        actor_user_id, actor_email, actor_role, action, entity_type, entity_id,
        previous_state, new_state, ip_address, user_agent, metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11::jsonb)
      RETURNING id, created_at`,
      [
        actorUserId,
        actorEmail,
        actorRole,
        action,
        entityType,
        entityId,
        previousState === null ? null : JSON.stringify(previousState),
        newState === null ? null : JSON.stringify(newState),
        ipAddress,
        userAgent,
        JSON.stringify(metadata),
      ]
    );
    return {
      id: Number(res.rows[0]?.id || 0),
      actorUserId,
      actorEmail,
      actorRole,
      action,
      entityType,
      entityId,
      previousState,
      newState,
      ipAddress,
      userAgent,
      metadata,
      createdAt: res.rows[0]?.created_at || new Date().toISOString(),
    };
  }

  if (isDemoMode(env)) {
    const store = demoStore || getSharedDemoAccountStore();
    const record = {
      id: store.nextAuditId++,
      actorUserId,
      actorEmail,
      actorRole,
      action,
      entityType,
      entityId,
      previousState,
      newState,
      ipAddress,
      userAgent,
      metadata,
      createdAt: new Date().toISOString(),
    };
    store.auditLogs.unshift(record);
    if (store.auditLogs.length > 1000) {
      store.auditLogs.length = 1000;
    }
    return record;
  }

  return null;
}

export async function listAuditLogs(
  pool,
  { limit = 50, action = '', entityType = '' } = {},
  { demoStore = null, env = process.env } = {}
) {
  const safeLimit = Math.max(1, Math.min(200, Number.parseInt(String(limit || 50), 10) || 50));
  const cleanAction = typeof action === 'string' ? action.trim() : '';
  const cleanEntityType = typeof entityType === 'string' ? entityType.trim() : '';

  if (!pool) {
    if (!isDemoMode(env)) return [];
    const store = demoStore || getSharedDemoAccountStore();
    let logs = store.auditLogs.slice();
    if (cleanAction) {
      logs = logs.filter((l) => l.action === cleanAction);
    }
    if (cleanEntityType) {
      logs = logs.filter((l) => l.entityType === cleanEntityType);
    }
    return logs.slice(0, safeLimit);
  }

  const conditions = [];
  const params = [];
  if (cleanAction) {
    params.push(cleanAction);
    conditions.push(`action = $${params.length}`);
  }
  if (cleanEntityType) {
    params.push(cleanEntityType);
    conditions.push(`entity_type = $${params.length}`);
  }
  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(safeLimit);

  const res = await pool.query(
    `SELECT id, actor_user_id, actor_email, actor_role, action, entity_type, entity_id,
            previous_state, new_state, ip_address, user_agent, metadata, created_at
     FROM audit_logs
     ${whereSql}
     ORDER BY created_at DESC, id DESC
     LIMIT $${params.length}`,
    params
  );

  return res.rows.map((r) => ({
    id: Number(r.id),
    actorUserId: r.actor_user_id === null ? null : Number(r.actor_user_id),
    actorEmail: r.actor_email || '',
    actorRole: r.actor_role || 'system',
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    previousState: r.previous_state ?? null,
    newState: r.new_state ?? null,
    ipAddress: r.ip_address || '',
    userAgent: r.user_agent || '',
    metadata: r.metadata || {},
    createdAt: r.created_at,
  }));
}
