import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import Stripe from 'stripe';
import { buildDemoSeedPayload } from '../../db/seed.js';
import { createApiRouter } from '../routes/api.js';
import { CommerceError } from './commerce.js';
import { createCheckoutIntent, handleStripeWebhook } from './payments.js';

const WEBHOOK_SECRET = 'whsec_test_maison_atelier_secret_key_12345';

/**
 * Full transactional PostgreSQL harness for Phase 2 payments & webhook tests:
 * - BEGIN / COMMIT / ROLLBACK snapshots
 * - SELECT ... FOR UPDATE row locking on orders & product_variants
 * - idempotency_key deduplication on orders
 * - webhook_events ON CONFLICT (event_id) DO NOTHING ledger
 * - stock_qty deduction & reserved_qty release across succeeded / failed / refunded webhooks
 */
function createPaymentsMockPgPool({ storeSettings } = {}) {
  const seed = buildDemoSeedPayload();
  const settings = {
    currency: seed.storeSettings.currency,
    free_shipping_threshold: seed.storeSettings.freeShippingThresholdCents,
    shipping_fee_cents: seed.storeSettings.shippingFeeCents,
    full_look_discount_rate: seed.storeSettings.fullLookDiscountRate,
    tax_rate: seed.storeSettings.taxRate,
    brand_name: seed.storeSettings.brandName,
    announcement_bar: seed.storeSettings.announcementBar,
    active_theme_preset: seed.storeSettings.activeThemePreset,
    ...(storeSettings || {}),
  };

  const productsById = new Map(seed.products.map((p) => [p.id, p]));
  const looksSource = seed.looks;

  const state = {
    variants: new Map(
      seed.variants.map((v) => [
        Number(v.id),
        {
          id: Number(v.id),
          product_id: v.productId,
          sku: v.sku,
          size: v.size,
          colorway: v.colorway,
          price_cents: v.priceCents,
          stock_qty: v.stockQty,
          reserved_qty: v.reservedQty ?? 0,
          available: v.available ?? true,
          is_demo: v.isDemo ?? true,
          product_name: productsById.get(v.productId)?.name || v.productId,
        },
      ])
    ),
    orders: [],
    orderItems: [],
    webhookEvents: new Map(),
    auditLogs: [],
    nextOrderId: 1,
    nextOrderSeq: 1001,
    nextOrderItemId: 1,
    nextWebhookId: 1,
    nextAuditId: 1,
  };

  const queryLog = [];
  let lockChain = Promise.resolve();

  function cloneState() {
    const variants = new Map();
    for (const [k, v] of state.variants.entries()) {
      variants.set(k, { ...v });
    }
    const webhookEvents = new Map();
    for (const [k, v] of state.webhookEvents.entries()) {
      webhookEvents.set(k, { ...v });
    }
    return {
      variants,
      orders: state.orders.map((o) => ({ ...o })),
      orderItems: state.orderItems.map((oi) => ({ ...oi })),
      webhookEvents,
      auditLogs: state.auditLogs.map((a) => ({ ...a })),
      nextOrderId: state.nextOrderId,
      nextOrderSeq: state.nextOrderSeq,
      nextOrderItemId: state.nextOrderItemId,
      nextWebhookId: state.nextWebhookId,
      nextAuditId: state.nextAuditId,
    };
  }

  return {
    state,
    queryLog,
    async query(sql, params = []) {
      const client = await this.connect();
      try {
        return await client.query(sql, params);
      } finally {
        client.release();
      }
    },
    async connect() {
      let releaseLock = null;
      let tx = null;

      const ensureTxSnapshot = () => {
        if (!tx) {
          tx = cloneState();
        }
        return tx;
      };

      const acquireLock = async () => {
        if (releaseLock) return;
        let resolved;
        const prev = lockChain;
        lockChain = new Promise((r) => {
          resolved = r;
        });
        await prev;
        releaseLock = resolved;
      };

      return {
        async query(sql, params = []) {
          const normalized = sql.replace(/\s+/g, ' ').trim();
          queryLog.push({ sql: normalized, params });

          if (normalized === 'BEGIN') {
            ensureTxSnapshot();
            return { rows: [], rowCount: 0 };
          }

          if (normalized === 'COMMIT') {
            if (tx) {
              state.variants = tx.variants;
              state.orders = tx.orders;
              state.orderItems = tx.orderItems;
              state.webhookEvents = tx.webhookEvents;
              state.auditLogs = tx.auditLogs;
              state.nextOrderId = tx.nextOrderId;
              state.nextOrderSeq = tx.nextOrderSeq;
              state.nextOrderItemId = tx.nextOrderItemId;
              state.nextWebhookId = tx.nextWebhookId;
              state.nextAuditId = tx.nextAuditId;
              tx = null;
            }
            if (releaseLock) {
              releaseLock();
              releaseLock = null;
            }
            return { rows: [], rowCount: 0 };
          }

          if (normalized === 'ROLLBACK') {
            tx = null;
            if (releaseLock) {
              releaseLock();
              releaseLock = null;
            }
            return { rows: [], rowCount: 0 };
          }

          const working = tx || state;

          if (normalized.startsWith('SELECT brand_name, announcement_bar')) {
            return { rows: [{ ...settings, updated_at: new Date().toISOString() }], rowCount: 1 };
          }

          if (normalized.startsWith('SELECT currency, free_shipping_threshold')) {
            return { rows: [{ ...settings }], rowCount: 1 };
          }

          if (normalized.includes('FROM orders WHERE idempotency_key = $1')) {
            const key = params[0];
            const found = working.orders.find((o) => o.idempotency_key === key);
            return found ? { rows: [{ ...found }], rowCount: 1 } : { rows: [], rowCount: 0 };
          }

          if (normalized.includes('FOR UPDATE OF pv')) {
            await acquireLock();
            const active = ensureTxSnapshot();
            const ids = Array.isArray(params[0]) ? params[0].map(Number) : [];
            const rows = ids
              .map((id) => active.variants.get(id))
              .filter(Boolean)
              .sort((a, b) => a.id - b.id)
              .map((r) => ({ ...r }));
            return { rows, rowCount: rows.length };
          }

          if (normalized.includes('FROM looks l JOIN look_pins lp')) {
            const rows = [];
            looksSource
              .filter((l) => l.lookType === 'runway')
              .forEach((look, lIdx) => {
                look.pins.forEach((pin) => {
                  rows.push({
                    id: lIdx + 1,
                    slug: look.slug,
                    name: look.name,
                    edition: look.edition,
                    product_id: pin.productId,
                  });
                });
              });
            return { rows, rowCount: rows.length };
          }

          if (normalized.startsWith('UPDATE product_variants SET reserved_qty = reserved_qty + $1')) {
            const qty = Number(params[0]);
            const variantId = Number(params[1]);
            const row = working.variants.get(variantId);
            if (!row) throw new Error(`Missing variant ${variantId}`);
            if (row.reserved_qty + qty > row.stock_qty) {
              throw new Error(`Insufficient stock for variant ${variantId}`);
            }
            row.reserved_qty += qty;
            return { rows: [], rowCount: 1 };
          }

          if (normalized.includes("nextval('orders_number_seq')")) {
            const seq = working.nextOrderSeq++;
            return { rows: [{ order_number: `ATL-${seq}` }], rowCount: 1 };
          }

          if (normalized.startsWith('INSERT INTO orders')) {
            const id = working.nextOrderId++;
            const row = {
              id,
              order_number: params[0],
              payment_status: 'pending_payment',
              fulfillment_status: 'reserved',
              currency: params[1],
              subtotal_cents: params[2],
              discount_cents: params[3],
              shipping_cents: params[4],
              tax_cents: params[5],
              total_cents: params[6],
              customer_name: params[7],
              customer_email: params[8],
              shipping_address: params[9],
              shipping_city: params[10],
              shipping_postal: params[11],
              shipping_country: params[12],
              matched_looks: JSON.parse(params[13]),
              notes: params[14],
              is_demo: params[15],
              idempotency_key: params[16],
              bundle_look_slug: params[17],
              stripe_payment_intent_id: null,
              stripe_charge_id: null,
              stock_committed: false,
              stock_released: false,
              expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
              created_at: new Date().toISOString(),
            };
            working.orders.push(row);
            return { rows: [{ ...row }], rowCount: 1 };
          }

          if (normalized.startsWith('INSERT INTO order_items')) {
            const id = working.nextOrderItemId++;
            working.orderItems.push({
              id,
              order_id: params[0],
              product_id: params[1],
              variant_id: params[2],
              sku: params[3],
              product_name: params[4],
              size: params[5],
              colorway: params[6],
              quantity: params[7],
              unit_price_cents: params[8],
              line_total_cents: params[9],
            });
            return { rows: [], rowCount: 1 };
          }

          if (normalized.startsWith('UPDATE orders SET stripe_payment_intent_id = $1')) {
            const piId = params[0];
            const orderId = Number(params[1]);
            const order = working.orders.find((o) => o.id === orderId);
            if (order) {
              order.stripe_payment_intent_id = piId;
            }
            return { rows: [], rowCount: order ? 1 : 0 };
          }

          if (normalized.startsWith('INSERT INTO webhook_events')) {
            await acquireLock();
            const active = ensureTxSnapshot();
            const [eventId, eventType, payloadJson] = params;
            if (active.webhookEvents.has(eventId)) {
              return { rows: [], rowCount: 0 };
            }
            const id = active.nextWebhookId++;
            active.webhookEvents.set(eventId, {
              id,
              event_id: eventId,
              event_type: eventType,
              payload: JSON.parse(payloadJson),
              processed_at: new Date().toISOString(),
            });
            return { rows: [{ id }], rowCount: 1 };
          }

          if (normalized.includes('FROM orders WHERE stripe_payment_intent_id = $1')) {
            const [piId, metaOrderId] = params;
            const found =
              working.orders.find((o) => piId && o.stripe_payment_intent_id === piId) ||
              working.orders.find((o) => metaOrderId != null && o.id === Number(metaOrderId));
            return found ? { rows: [{ ...found }], rowCount: 1 } : { rows: [], rowCount: 0 };
          }

          if (normalized.includes('FROM orders WHERE ($1::text IS NOT NULL AND stripe_charge_id = $1::text)')) {
            const [chargeId, piId] = params;
            const found =
              working.orders.find((o) => chargeId && o.stripe_charge_id === chargeId) ||
              working.orders.find((o) => piId && o.stripe_payment_intent_id === piId);
            return found ? { rows: [{ ...found }], rowCount: 1 } : { rows: [], rowCount: 0 };
          }

          if (normalized.startsWith('SELECT variant_id, SUM(quantity)::int AS qty FROM order_items')) {
            const orderId = Number(params[0]);
            const byVariant = new Map();
            for (const item of working.orderItems) {
              if (Number(item.order_id) === orderId) {
                byVariant.set(item.variant_id, (byVariant.get(item.variant_id) || 0) + Number(item.quantity));
              }
            }
            const rows = Array.from(byVariant.entries())
              .sort((a, b) => a[0] - b[0])
              .map(([variant_id, qty]) => ({ variant_id, qty }));
            return { rows, rowCount: rows.length };
          }

          if (normalized.startsWith('SELECT id FROM product_variants WHERE id = ANY($1::bigint[])')) {
            const ids = Array.isArray(params[0]) ? params[0].map(Number) : [];
            const rows = ids
              .map((id) => working.variants.get(id))
              .filter(Boolean)
              .sort((a, b) => a.id - b.id)
              .map((r) => ({ id: r.id }));
            return { rows, rowCount: rows.length };
          }

          if (normalized.startsWith('UPDATE product_variants SET stock_qty = GREATEST(0, stock_qty - $1)')) {
            const qty = Number(params[0]);
            const variantId = Number(params[1]);
            const row = working.variants.get(variantId);
            if (row) {
              row.stock_qty = Math.max(0, row.stock_qty - qty);
              row.reserved_qty = Math.max(0, row.reserved_qty - qty);
            }
            return { rows: [], rowCount: row ? 1 : 0 };
          }

          if (normalized.startsWith('UPDATE product_variants SET reserved_qty = GREATEST(0, reserved_qty - $1)')) {
            const qty = Number(params[0]);
            const variantId = Number(params[1]);
            const row = working.variants.get(variantId);
            if (row) {
              row.reserved_qty = Math.max(0, row.reserved_qty - qty);
            }
            return { rows: [], rowCount: row ? 1 : 0 };
          }

          if (normalized.startsWith("UPDATE orders SET payment_status = 'paid'")) {
            const [chargeId, piId, orderId] = params;
            const order = working.orders.find((o) => o.id === Number(orderId));
            if (order) {
              order.payment_status = 'paid';
              if (order.fulfillment_status === 'reserved') {
                order.fulfillment_status = 'unfulfilled';
              }
              order.stock_committed = true;
              if (chargeId) order.stripe_charge_id = chargeId;
              if (!order.stripe_payment_intent_id && piId) order.stripe_payment_intent_id = piId;
            }
            return { rows: [], rowCount: order ? 1 : 0 };
          }

          if (normalized.startsWith("UPDATE orders SET payment_status = 'failed'")) {
            const [orderId] = params;
            const order = working.orders.find((o) => o.id === Number(orderId));
            if (order) {
              order.payment_status = 'failed';
              order.fulfillment_status = 'cancelled';
              order.stock_released = true;
            }
            return { rows: [], rowCount: order ? 1 : 0 };
          }

          if (normalized.startsWith("UPDATE orders SET payment_status = 'refunded'")) {
            const [chargeId, orderId] = params;
            const order = working.orders.find((o) => o.id === Number(orderId));
            if (order) {
              order.payment_status = 'refunded';
              if (order.fulfillment_status === 'reserved' || order.fulfillment_status === 'unfulfilled') {
                order.fulfillment_status = 'cancelled';
              }
              if (chargeId) order.stripe_charge_id = chargeId;
            }
            return { rows: [], rowCount: order ? 1 : 0 };
          }

          if (normalized.startsWith('INSERT INTO audit_logs')) {
            const id = working.nextAuditId++;
            const row = {
              id,
              actor_user_id: params[0],
              actor_email: params[1],
              actor_role: params[2],
              action: params[3],
              entity_type: params[4],
              entity_id: params[5],
              created_at: new Date().toISOString(),
            };
            working.auditLogs.push(row);
            return { rows: [{ id: row.id, created_at: row.created_at }], rowCount: 1 };
          }

          throw new Error(`Unhandled SQL in mock payments pool: ${normalized}`);
        },
        release() {
          if (releaseLock) {
            releaseLock();
            releaseLock = null;
          }
        },
      };
    },
  };
}

function createFakeStripeClient({ shouldFailCreate = false } = {}) {
  const realStripe = new Stripe('sk_test_fake_key_for_unit_tests');
  const createdIntents = [];
  const storedById = new Map();
  let seq = 1;

  return {
    createdIntents,
    webhooks: realStripe.webhooks,
    paymentIntents: {
      async create(payload, options = {}) {
        if (shouldFailCreate) {
          throw new Error('Stripe API upstream failure');
        }
        const id = `pi_test_${seq++}`;
        const pi = {
          id,
          client_secret: `${id}_secret_abc123`,
          amount: payload.amount,
          currency: payload.currency,
          metadata: payload.metadata,
          idempotencyKey: options.idempotencyKey,
        };
        createdIntents.push(pi);
        storedById.set(id, pi);
        return pi;
      },
      async retrieve(id) {
        const existing = storedById.get(id);
        if (!existing) throw new Error(`Unknown PaymentIntent ${id}`);
        return existing;
      },
    },
  };
}

const LIVE_ENV = {
  DEMO_MODE: 'false',
  STRIPE_SECRET_KEY: 'sk_test_live_mode_key',
  STRIPE_PUBLISHABLE_KEY: 'pk_test_live_mode_key',
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
};

function firstVariantOf(productId) {
  const seed = buildDemoSeedPayload();
  return seed.variants.find((v) => v.productId === productId && v.available).id;
}

test('DEMO_MODE=false strictly refuses fake fallback when DB or Stripe keys are missing', async () => {
  const variantId = firstVariantOf('w-espresso-loafers');

  await assert.rejects(
    () =>
      createCheckoutIntent({
        pool: null,
        env: LIVE_ENV,
        payload: { items: [{ variantId, quantity: 1 }] },
      }),
    (err) => err instanceof CommerceError && err.status === 503 && err.code === 'DATABASE_NOT_CONFIGURED'
  );

  const pool = createPaymentsMockPgPool();
  await assert.rejects(
    () =>
      createCheckoutIntent({
        pool,
        env: { DEMO_MODE: 'false', STRIPE_SECRET_KEY: '', STRIPE_PUBLISHABLE_KEY: '' },
        payload: { items: [{ variantId, quantity: 1 }] },
      }),
    (err) => err instanceof CommerceError && err.status === 503 && err.code === 'STRIPE_NOT_CONFIGURED'
  );
});

test('createCheckoutIntent enforces server-side Full Look discount math and ignores tampered client totals', async () => {
  const seed = buildDemoSeedPayload();
  // Custom admin discount rate of 15% + free shipping at $300 stored in store_settings
  const pool = createPaymentsMockPgPool({
    storeSettings: {
      full_look_discount_rate: 0.15,
      free_shipping_threshold: 30000,
      shipping_fee_cents: 1800,
      tax_rate: 0,
    },
  });
  const stripeClient = createFakeStripeClient();

  const look1Ids = [
    'w-espresso-loafers',
    'w-cream-trousers',
    'w-ivory-ribbed-tank',
    'w-charcoal-blazer',
  ];
  const lineItems = look1Ids.map((pid) => ({
    variantId: firstVariantOf(pid),
    quantity: 1,
    priceCents: 1, // Attempted client price tamper
  }));

  const expectedSubtotal = lineItems.reduce((sum, item) => {
    const v = seed.variants.find((vr) => vr.id === item.variantId);
    return sum + v.priceCents;
  }, 0);
  const expectedDiscount = Math.round(expectedSubtotal * 0.15);
  const expectedTotal = expectedSubtotal - expectedDiscount; // > $300 free shipping

  const result = await createCheckoutIntent({
    pool,
    stripeClient,
    env: LIVE_ENV,
    headerIdempotencyKey: 'idem-key-full-look-01',
    payload: {
      lookSlug: 'tailored-atelier',
      totalCents: 100, // Attempted total tamper
      discountCents: 999999,
      items: lineItems,
    },
  });

  assert.equal(result.mode, 'stripe');
  assert.equal(result.demoMode, false);
  assert.equal(result.orderNumber, 'ATL-1001');
  assert.ok(result.clientSecret.startsWith('pi_test_1_secret_'));
  assert.equal(result.pricing.subtotalCents, expectedSubtotal);
  assert.equal(result.pricing.discountCents, expectedDiscount);
  assert.equal(result.pricing.shippingCents, 0);
  assert.equal(result.pricing.totalCents, expectedTotal);
  assert.equal(result.pricing.matchedLooks.length, 1);
  assert.equal(stripeClient.createdIntents[0].amount, expectedTotal);

  // Idempotency retry returns identical PaymentIntent without double-reserving stock
  const retry = await createCheckoutIntent({
    pool,
    stripeClient,
    env: LIVE_ENV,
    headerIdempotencyKey: 'idem-key-full-look-01',
    payload: {
      lookSlug: 'tailored-atelier',
      items: lineItems,
    },
  });
  assert.equal(retry.reused, true);
  assert.equal(retry.clientSecret, result.clientSecret);
  assert.equal(stripeClient.createdIntents.length, 1);
  assert.equal(pool.state.orders.length, 1);
  for (const li of lineItems) {
    assert.equal(pool.state.variants.get(li.variantId).reserved_qty, 1);
  }

  // Incomplete look (missing trousers) gets $0 bundle discount even when lookSlug is passed
  const partialRes = await createCheckoutIntent({
    pool,
    stripeClient,
    env: LIVE_ENV,
    headerIdempotencyKey: 'idem-key-partial-look-02',
    payload: {
      lookSlug: 'tailored-atelier',
      items: lineItems.slice(0, 3),
    },
  });
  assert.equal(partialRes.pricing.discountCents, 0);
  assert.equal(partialRes.pricing.matchedLooks.length, 0);
});

test('createCheckoutIntent rolls back stock reservation when Stripe PaymentIntent creation throws', async () => {
  const pool = createPaymentsMockPgPool();
  const failingStripe = createFakeStripeClient({ shouldFailCreate: true });
  const variantId = firstVariantOf('w-espresso-loafers');

  await assert.rejects(
    () =>
      createCheckoutIntent({
        pool,
        stripeClient: failingStripe,
        env: LIVE_ENV,
        payload: { items: [{ variantId, quantity: 2 }] },
      }),
    /Stripe API upstream failure/
  );

  assert.equal(pool.state.variants.get(variantId).reserved_qty, 0);
  assert.equal(pool.state.orders.length, 0);
  assert.ok(pool.queryLog.some((q) => q.sql === 'ROLLBACK'));
});

test('Stripe webhook signature verification rejects missing, tampered, or invalid signatures before DB mutation', async () => {
  const pool = createPaymentsMockPgPool();
  const stripe = new Stripe('sk_test_verify_helper');
  const rawPayload = Buffer.from(
    JSON.stringify({
      id: 'evt_sig_bad_001',
      type: 'payment_intent.succeeded',
      data: { object: { id: 'pi_test_1', metadata: { orderId: '1' } } },
    }),
    'utf8'
  );

  await assert.rejects(
    () =>
      handleStripeWebhook({
        pool,
        env: LIVE_ENV,
        rawBody: rawPayload,
        signature: '',
      }),
    (err) => err instanceof CommerceError && err.status === 400 && err.code === 'MISSING_WEBHOOK_SIGNATURE'
  );

  await assert.rejects(
    () =>
      handleStripeWebhook({
        pool,
        env: LIVE_ENV,
        rawBody: rawPayload,
        signature: 't=1700000000,v1=deadbeef',
      }),
    (err) => err instanceof CommerceError && err.status === 400 && err.code === 'INVALID_WEBHOOK_SIGNATURE'
  );

  const validSig = stripe.webhooks.generateTestHeaderString({
    payload: rawPayload.toString('utf8'),
    secret: WEBHOOK_SECRET,
  });
  const tamperedBody = Buffer.from(rawPayload.toString('utf8').replace('pi_test_1', 'pi_evil_999'), 'utf8');

  await assert.rejects(
    () =>
      handleStripeWebhook({
        pool,
        env: LIVE_ENV,
        rawBody: tamperedBody,
        signature: validSig,
      }),
    (err) => err instanceof CommerceError && err.status === 400 && err.code === 'INVALID_WEBHOOK_SIGNATURE'
  );

  assert.equal(pool.state.webhookEvents.size, 0);
});

test('HTTP POST /api/webhooks/stripe verifies raw body signature, enforces duplicate idempotency, commits stock on succeed, releases on fail, and handles refund', async () => {
  const pool = createPaymentsMockPgPool();
  const stripeClient = createFakeStripeClient();
  const app = express();
  app.use('/api', createApiRouter({ getPoolFn: () => pool, stripeClient, env: LIVE_ENV }));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const loafersId = firstVariantOf('w-espresso-loafers');
  const sneakerId = 57015167025457; // steel-court-low size 40
  const initialLoafersStock = pool.state.variants.get(loafersId).stock_qty;
  const initialSneakerStock = pool.state.variants.get(sneakerId).stock_qty;

  try {
    // 1. Create pending payment order #1 via HTTP
    const intent1Res = await fetch(`${baseUrl}/checkout/create-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'http-idem-order-001',
      },
      body: JSON.stringify({
        items: [{ variantId: loafersId, quantity: 2 }],
      }),
    });
    assert.equal(intent1Res.status, 201);
    const intent1 = await intent1Res.json();
    assert.equal(intent1.orderNumber, 'ATL-1001');
    assert.equal(pool.state.variants.get(loafersId).reserved_qty, 2);

    // 2. Unsigned webhook over HTTP fails with 400
    const unsignedRes = await fetch(`${baseUrl}/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'evt_unsigned', type: 'payment_intent.succeeded', data: { object: {} } }),
    });
    assert.equal(unsignedRes.status, 400);

    // 3. Valid signed payment_intent.succeeded commits stock & marks paid
    const successPayload = JSON.stringify({
      id: 'evt_succeeded_001',
      type: 'payment_intent.succeeded',
      data: {
        object: {
          id: intent1.paymentIntentId,
          latest_charge: 'ch_test_001',
          metadata: { orderId: String(intent1.orderId) },
        },
      },
    });
    const successSig = stripeClient.webhooks.generateTestHeaderString({
      payload: successPayload,
      secret: WEBHOOK_SECRET,
    });

    const whOk = await fetch(`${baseUrl}/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': successSig },
      body: successPayload,
    });
    assert.equal(whOk.status, 200);
    const whOkJson = await whOk.json();
    assert.equal(whOkJson.duplicate, false);
    assert.equal(whOkJson.paymentStatus, 'paid');

    assert.equal(pool.state.variants.get(loafersId).stock_qty, initialLoafersStock - 2);
    assert.equal(pool.state.variants.get(loafersId).reserved_qty, 0);
    assert.equal(pool.state.orders[0].payment_status, 'paid');
    assert.equal(pool.state.orders[0].fulfillment_status, 'unfulfilled');
    assert.equal(pool.state.orders[0].stripe_charge_id, 'ch_test_001');

    // 4. Duplicate webhook replay returns duplicate: true and NEVER double-deducts stock
    const whDup = await fetch(`${baseUrl}/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': successSig },
      body: successPayload,
    });
    assert.equal(whDup.status, 200);
    const whDupJson = await whDup.json();
    assert.equal(whDupJson.duplicate, true);
    assert.equal(pool.state.variants.get(loafersId).stock_qty, initialLoafersStock - 2);
    assert.equal(pool.state.variants.get(loafersId).reserved_qty, 0);

    // 5. charge.refunded updates order #1 status to refunded
    const refundPayload = JSON.stringify({
      id: 'evt_refund_001',
      type: 'charge.refunded',
      data: {
        object: {
          id: 'ch_test_001',
          payment_intent: intent1.paymentIntentId,
        },
      },
    });
    const refundSig = stripeClient.webhooks.generateTestHeaderString({
      payload: refundPayload,
      secret: WEBHOOK_SECRET,
    });
    const whRefund = await fetch(`${baseUrl}/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': refundSig },
      body: refundPayload,
    });
    assert.equal(whRefund.status, 200);
    const whRefundJson = await whRefund.json();
    assert.equal(whRefundJson.paymentStatus, 'refunded');
    assert.equal(pool.state.orders[0].payment_status, 'refunded');
    assert.equal(pool.state.orders[0].fulfillment_status, 'cancelled');

    // 6. Create pending payment order #2 then trigger payment_intent.payment_failed -> releases reservation
    const intent2Res = await fetch(`${baseUrl}/checkout/create-intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'http-idem-order-002',
      },
      body: JSON.stringify({
        items: [{ variantId: sneakerId, quantity: 3 }],
      }),
    });
    assert.equal(intent2Res.status, 201);
    const intent2 = await intent2Res.json();
    assert.equal(pool.state.variants.get(sneakerId).reserved_qty, 3);

    const failPayload = JSON.stringify({
      id: 'evt_failed_002',
      type: 'payment_intent.payment_failed',
      data: {
        object: {
          id: intent2.paymentIntentId,
          metadata: { orderId: String(intent2.orderId) },
        },
      },
    });
    const failSig = stripeClient.webhooks.generateTestHeaderString({
      payload: failPayload,
      secret: WEBHOOK_SECRET,
    });

    const whFail = await fetch(`${baseUrl}/webhooks/stripe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': failSig },
      body: failPayload,
    });
    assert.equal(whFail.status, 200);
    const whFailJson = await whFail.json();
    assert.equal(whFailJson.paymentStatus, 'failed');
    assert.equal(pool.state.variants.get(sneakerId).stock_qty, initialSneakerStock);
    assert.equal(pool.state.variants.get(sneakerId).reserved_qty, 0);
    assert.equal(pool.state.orders[1].payment_status, 'failed');
    assert.equal(pool.state.orders[1].fulfillment_status, 'cancelled');
    assert.equal(pool.state.auditLogs.length, 3);
    assert.deepEqual(
      pool.state.auditLogs.map((a) => a.action),
      ['webhook.payment_intent.succeeded', 'webhook.charge.refunded', 'webhook.payment_intent.payment_failed']
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('DEMO_MODE=true checkout intent returns explicit Demo Checkout label when DB is absent', async () => {
  const variantId = firstVariantOf('w-espresso-loafers');
  const demoRes = await createCheckoutIntent({
    pool: null,
    env: { DEMO_MODE: 'true' },
    payload: { items: [{ variantId, quantity: 1 }] },
  });

  assert.equal(demoRes.mode, 'demo');
  assert.equal(demoRes.demoMode, true);
  assert.equal(demoRes.label, 'Demo Checkout — No Real Charge');
  assert.equal(demoRes.clientSecret, null);
});
