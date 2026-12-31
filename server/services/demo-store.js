import { buildDemoSeedPayload } from '../../db/seed.js';

/**
 * In-memory preview store used strictly when DEMO_MODE=true and PostgreSQL
 * DATABASE_URL is not configured. Never used when pool is present or DEMO_MODE=false.
 */
export function createDemoAccountStore() {
  const seed = buildDemoSeedPayload();
  const productIds = new Set(seed.products.map((p) => p.id));
  const lookSlugs = new Set(seed.looks.map((l) => l.slug));

  return {
    productIds,
    lookSlugs,
    usersById: new Map(),
    usersByEmail: new Map(),
    sessionsByHash: new Map(),
    wishlistsByUserId: new Map(),
    savedLooksByUserId: new Map(),
    orders: [],
    auditLogs: [],
    nextUserId: 1,
    nextOrderId: 1,
    nextOrderSeq: 1001,
    nextAuditId: 1,
  };
}

let sharedStore = null;

export function getSharedDemoAccountStore() {
  if (!sharedStore) {
    sharedStore = createDemoAccountStore();
  }
  return sharedStore;
}

export function resetSharedDemoAccountStore() {
  sharedStore = createDemoAccountStore();
  return sharedStore;
}
