import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { buildDemoSeedPayload, resetDemoData, seedDatabase } from '../../db/seed.js';
import { createApiRouter } from '../routes/api.js';
import { CommerceError, getStoreConfig, listLooks, listProducts, reserveOrder } from './commerce.js';

/**
 * Deterministic in-memory PostgreSQL transactional harness supporting:
 * - BEGIN / COMMIT / ROLLBACK isolation snapshots
 * - Serialized row-lock simulation (SELECT ... FOR UPDATE OF pv)
 * - Sequential orders_number_seq + product_variants stock updates
 */
function createMockPgPool({ initialVariants, storeSettings, looks } = {}) {
  const seed = buildDemoSeedPayload();
  const settings = storeSettings || {
    currency: seed.storeSettings.currency,
    free_shipping_threshold: seed.storeSettings.freeShippingThresholdCents,
    shipping_fee_cents: seed.storeSettings.shippingFeeCents,
    full_look_discount_rate: seed.storeSettings.fullLookDiscountRate,
    tax_rate: seed.storeSettings.taxRate,
    brand_name: seed.storeSettings.brandName,
    announcement_bar: seed.storeSettings.announcementBar,
    active_theme_preset: seed.storeSettings.activeThemePreset,
  };

  const productsById = new Map(seed.products.map((p) => [p.id, p]));
  const variantsSource = initialVariants || seed.variants;
  const looksSource = looks || seed.looks;

  const state = {
    variants: new Map(
      variantsSource.map((v) => [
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
    nextOrderId: 1,
    nextOrderSeq: 1001,
    nextOrderItemId: 1,
  };

  const queryLog = [];
  let lockChain = Promise.resolve();

  function cloneVariantsMap(source) {
    const copy = new Map();
    for (const [k, v] of source.entries()) {
      copy.set(k, { ...v });
    }
    return copy;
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
      let releaseRowLock = null;
      let snapshot = null;

      return {
        async query(sql, params = []) {
          const normalized = sql.replace(/\s+/g, ' ').trim();
          queryLog.push({ sql: normalized, params });

          if (normalized === 'BEGIN') {
            return { rows: [], rowCount: 0 };
          }

          if (normalized === 'COMMIT') {
            if (snapshot) {
              state.variants = snapshot.variants;
              state.orders = snapshot.orders;
              state.orderItems = snapshot.orderItems;
              state.nextOrderId = snapshot.nextOrderId;
              state.nextOrderSeq = snapshot.nextOrderSeq;
              state.nextOrderItemId = snapshot.nextOrderItemId;
              snapshot = null;
            }
            if (releaseRowLock) {
              releaseRowLock();
              releaseRowLock = null;
            }
            return { rows: [], rowCount: 0 };
          }

          if (normalized === 'ROLLBACK') {
            snapshot = null;
            if (releaseRowLock) {
              releaseRowLock();
              releaseRowLock = null;
            }
            return { rows: [], rowCount: 0 };
          }

          if (normalized.includes('FOR UPDATE OF pv')) {
            // Serialize transactions holding FOR UPDATE row locks just like Postgres
            let acquired;
            const waitPrev = lockChain;
            lockChain = new Promise((resolve) => {
              acquired = resolve;
            });
            await waitPrev;
            releaseRowLock = acquired;

            snapshot = {
              variants: cloneVariantsMap(state.variants),
              orders: state.orders.map((o) => ({ ...o })),
              orderItems: state.orderItems.map((oi) => ({ ...oi })),
              nextOrderId: state.nextOrderId,
              nextOrderSeq: state.nextOrderSeq,
              nextOrderItemId: state.nextOrderItemId,
            };

            const ids = Array.isArray(params[0]) ? params[0].map(Number) : [];
            const rows = ids
              .map((id) => snapshot.variants.get(id))
              .filter(Boolean)
              .sort((a, b) => a.id - b.id)
              .map((r) => ({ ...r }));
            return { rows, rowCount: rows.length };
          }

          if (normalized.startsWith('SELECT currency, free_shipping_threshold')) {
            return { rows: [{ ...settings }], rowCount: 1 };
          }

          if (normalized.startsWith('SELECT brand_name, announcement_bar')) {
            return { rows: [{ ...settings, updated_at: new Date().toISOString() }], rowCount: 1 };
          }

          if (normalized.startsWith('SELECT COUNT(*)::int AS total FROM products p')) {
            const editionParam = params[0];
            const filtered = editionParam
              ? seed.products.filter((p) => p.edition === editionParam || p.edition === 'unisex')
              : seed.products;
            return { rows: [{ total: filtered.length }], rowCount: 1 };
          }

          if (normalized.startsWith('SELECT p.id, p.sku, p.name')) {
            const limitParam = Number(params[params.length - 2] || 24);
            const offsetParam = Number(params[params.length - 1] || 0);
            let rows = seed.products.map((p) => ({
              id: p.id,
              sku: p.sku,
              name: p.name,
              brand: p.brand,
              type: p.type,
              edition: p.edition,
              category: p.category,
              filter_group: p.filterGroup,
              layer_order: p.layerOrder,
              size_guide: p.sizeGuide,
              option_label: p.optionLabel,
              base_price_cents: p.basePriceCents,
              image_url: p.imageUrl,
              hover_image_url: p.hoverImageUrl,
              alt_text: p.altText,
              fabric: p.fabric,
              fit_note: p.fitNote,
              care: p.care,
              swatches: p.swatches,
              sizes: p.sizes,
              url: p.url,
            }));
            if (params.length >= 3 && typeof params[0] === 'string' && !params[0].startsWith('%')) {
              const ed = params[0];
              if (ed === 'men' || ed === 'women' || ed === 'unisex') {
                rows = rows.filter((r) => r.edition === ed || r.edition === 'unisex');
              }
            }
            if (params.length >= 4 && typeof params[1] === 'string') {
              const cat = params[1];
              rows = rows.filter((r) => r.category === cat || r.filter_group === cat);
            }
            const sliced = rows.slice(offsetParam, offsetParam + limitParam);
            return { rows: sliced, rowCount: sliced.length };
          }

          if (normalized.startsWith('SELECT id, product_id, sku, size, colorway, price_cents, stock_qty')) {
            const prodIds = new Set(Array.isArray(params[0]) ? params[0] : []);
            const rows = Array.from(state.variants.values()).filter((v) => prodIds.has(v.product_id));
            return { rows, rowCount: rows.length };
          }

          if (normalized.startsWith('SELECT l.id, l.slug, l.name, l.edition, l.look_type')) {
            let filtered = looksSource.map((l, idx) => ({
              id: idx + 1,
              slug: l.slug,
              name: l.name,
              edition: l.edition,
              look_type: l.lookType,
              eyebrow: l.eyebrow,
              description: l.description,
              image_url: l.imageUrl,
              thumb_image_url: l.thumbImageUrl,
              alt_text: l.altText,
              sort_order: l.sortOrder,
            }));
            if (typeof params[0] === 'string' && (params[0] === 'women' || params[0] === 'men')) {
              filtered = filtered.filter((l) => l.edition === params[0]);
            }
            if (params.includes('runway')) {
              filtered = filtered.filter((l) => l.look_type === 'runway');
            }
            return { rows: filtered, rowCount: filtered.length };
          }

          if (normalized.startsWith('SELECT lp.look_id, lp.pin_number, lp.product_id')) {
            const lookIdSet = new Set(Array.isArray(params[0]) ? params[0].map(Number) : []);
            const rows = [];
            looksSource.forEach((l, idx) => {
              const lid = idx + 1;
              if (!lookIdSet.has(lid)) return;
              l.pins.forEach((pin) => {
                const p = productsById.get(pin.productId);
                rows.push({
                  look_id: lid,
                  pin_number: pin.pinNumber,
                  product_id: pin.productId,
                  x_percent: pin.xPercent,
                  y_percent: pin.yPercent,
                  sort_order: pin.sortOrder,
                  product_name: p?.name || pin.productId,
                  base_price_cents: p?.basePriceCents || 0,
                  image_url: p?.imageUrl || '',
                });
              });
            });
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
            const targetMap = snapshot ? snapshot.variants : state.variants;
            const row = targetMap.get(variantId);
            if (!row) {
              throw new Error(`Missing variant ${variantId} during update`);
            }
            if (row.reserved_qty + qty > row.stock_qty) {
              throw new Error(`Check constraint violation on variant ${variantId}`);
            }
            row.reserved_qty += qty;
            return { rows: [], rowCount: 1 };
          }

          if (normalized.includes("nextval('orders_number_seq')")) {
            const seq = snapshot ? snapshot.nextOrderSeq++ : state.nextOrderSeq++;
            return { rows: [{ order_number: `ATL-${seq}` }], rowCount: 1 };
          }

          if (normalized.startsWith('INSERT INTO orders')) {
            const targetOrders = snapshot ? snapshot.orders : state.orders;
            const id = snapshot ? snapshot.nextOrderId++ : state.nextOrderId++;
            const row = {
              id,
              order_number: params[0],
              payment_status: 'pending',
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
              expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
              created_at: new Date().toISOString(),
            };
            targetOrders.push(row);
            return { rows: [row], rowCount: 1 };
          }

          if (normalized.startsWith('INSERT INTO order_items')) {
            const targetItems = snapshot ? snapshot.orderItems : state.orderItems;
            const id = snapshot ? snapshot.nextOrderItemId++ : state.nextOrderItemId++;
            targetItems.push({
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

          throw new Error(`Unhandled SQL in mock pool: ${normalized}`);
        },
        release() {
          if (releaseRowLock) {
            releaseRowLock();
            releaseRowLock = null;
          }
        },
      };
    },
  };
}

const VALID_CUSTOMER = {
  name: 'Elena Vance',
  email: 'elena@maisonatelier.example',
  address: '412 Mercer St',
  city: 'New York',
  postal: '10013',
  country: 'US',
};

test('demo seed payload contains all 27 products, 128 variants with unique SKUs, and 14 looks', () => {
  const seed = buildDemoSeedPayload();
  assert.equal(seed.products.length, 27);
  assert.equal(seed.variants.length, 128);
  assert.equal(seed.looks.length, 14); // 6 women runway + 6 men runway + 2 editorial lookbooks

  const variantSkus = new Set(seed.variants.map((v) => v.sku));
  assert.equal(variantSkus.size, seed.variants.length);

  const productSkus = new Set(seed.products.map((p) => p.sku));
  assert.equal(productSkus.size, seed.products.length);

  const productIds = new Set(seed.products.map((p) => p.id));
  for (const look of seed.looks) {
    assert.ok(look.pins.length > 0, `Look ${look.slug} must have pins`);
    for (const pin of look.pins) {
      assert.ok(productIds.has(pin.productId), `Pin product ${pin.productId} missing`);
      assert.ok(pin.xPercent >= 0 && pin.xPercent <= 100);
      assert.ok(pin.yPercent >= 0 && pin.yPercent <= 100);
    }
  }
});

test('reserveOrder executes deadlock-safe SELECT FOR UPDATE and decrements available stock inside transaction', async () => {
  const pool = createMockPgPool();
  const seed = buildDemoSeedPayload();
  const firstVariantOf = (pid) => seed.variants.find((v) => v.productId === pid && v.available).id;

  // Women Look 01 (Tailored Atelier): all 4 items -> qualifies for 10% Full Look Edit discount
  const wLoafersVar = firstVariantOf('w-espresso-loafers');
  const wCreamTrousersVar = firstVariantOf('w-cream-trousers');
  const wIvoryTankVar = firstVariantOf('w-ivory-ribbed-tank');
  const wCharcoalBlazerVar = firstVariantOf('w-charcoal-blazer');

  // Deliberately pass variant IDs out of order to assert deadlock-safe ascending lock order
  const order = await reserveOrder(pool, {
    items: [
      { variantId: wCharcoalBlazerVar, quantity: 1 },
      { variantId: wLoafersVar, quantity: 1, colorway: 'Dark Espresso' },
      { variantId: wIvoryTankVar, quantity: 1 },
      { variantId: wCreamTrousersVar, quantity: 1 },
    ],
    customer: VALID_CUSTOMER,
  });

  assert.equal(order.orderNumber, 'ATL-1001');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.fulfillmentStatus, 'reserved');
  assert.equal(order.matchedLooks.length, 1);
  assert.equal(order.matchedLooks[0].slug, 'tailored-atelier');
  assert.ok(order.discountCents > 0);
  assert.equal(order.shippingCents, 0); // > $250 threshold after discount
  assert.equal(order.totalCents, order.subtotalCents - order.discountCents);

  // Confirm row lock SQL ran with sorted ascending variant IDs
  const lockQuery = pool.queryLog.find((entry) => entry.sql.includes('FOR UPDATE OF pv'));
  assert.ok(lockQuery);
  assert.ok(lockQuery.sql.includes('ORDER BY pv.id ASC'));
  assert.deepEqual(
    lockQuery.params[0],
    [wLoafersVar, wCreamTrousersVar, wIvoryTankVar, wCharcoalBlazerVar].sort((a, b) => a - b)
  );

  // Confirm reserved_qty updated cleanly on all 4 locked variants
  assert.equal(pool.state.variants.get(wLoafersVar).reserved_qty, 1);
  assert.equal(pool.state.variants.get(wCreamTrousersVar).reserved_qty, 1);
  assert.equal(pool.state.variants.get(wIvoryTankVar).reserved_qty, 1);
  assert.equal(pool.state.variants.get(wCharcoalBlazerVar).reserved_qty, 1);
  assert.equal(pool.state.orders.length, 1);
  assert.equal(pool.state.orderItems.length, 4);
});

test('reserveOrder prevents overselling and rolls back when requested qty exceeds available stock', async () => {
  const pool = createMockPgPool();
  const variantId = 57015167025457; // steel-court-low size 40 ($149)
  const target = pool.state.variants.get(variantId);
  target.stock_qty = 3;
  target.reserved_qty = 1; // Only 2 left available

  await assert.rejects(
    () =>
      reserveOrder(pool, {
        items: [
          { variantId, quantity: 2, colorway: 'Steel Grey' },
          { variantId, quantity: 1, colorway: 'Slate Graphite' }, // Total requested = 3 > 2 available!
        ],
        customer: VALID_CUSTOMER,
      }),
    (err) => {
      assert.ok(err instanceof CommerceError);
      assert.equal(err.status, 409);
      assert.equal(err.code, 'INSUFFICIENT_STOCK');
      assert.equal(err.details.unavailable.length, 1);
      assert.equal(err.details.unavailable[0].requestedQty, 3);
      assert.equal(err.details.unavailable[0].availableQty, 2);
      return true;
    }
  );

  // Assert transaction rolled back completely
  assert.equal(pool.state.variants.get(variantId).reserved_qty, 1);
  assert.equal(pool.state.orders.length, 0);
  assert.equal(pool.state.orderItems.length, 0);
  assert.ok(pool.queryLog.some((q) => q.sql === 'ROLLBACK'));
});

test('concurrent reserveOrder requests for last remaining unit allow one winner and reject the other with 409', async () => {
  const pool = createMockPgPool();
  const variantId = 57015167025457; // $149 sneaker (< $250 threshold -> $18 shipping)
  const target = pool.state.variants.get(variantId);
  target.stock_qty = 1;
  target.reserved_qty = 0;

  const [first, second] = await Promise.allSettled([
    reserveOrder(pool, {
      items: [{ variantId, quantity: 1 }],
      customer: VALID_CUSTOMER,
    }),
    reserveOrder(pool, {
      items: [{ variantId, quantity: 1 }],
      customer: { ...VALID_CUSTOMER, name: 'Julian Mercer', email: 'julian@atelier.example' },
    }),
  ]);

  const fulfilled = [first, second].filter((r) => r.status === 'fulfilled');
  const rejected = [first, second].filter((r) => r.status === 'rejected');

  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(fulfilled[0].value.orderNumber, 'ATL-1001');
  assert.equal(fulfilled[0].value.subtotalCents, 14900);
  assert.equal(fulfilled[0].value.shippingCents, 1800);
  assert.equal(fulfilled[0].value.totalCents, 16700);
  assert.equal(rejected[0].reason.status, 409);
  assert.equal(rejected[0].reason.code, 'INSUFFICIENT_STOCK');
  assert.equal(pool.state.variants.get(variantId).reserved_qty, 1);
  assert.equal(pool.state.orders.length, 1);
});

test('reserveOrder validates inputs, ignores client price tampering, and handles unconfigured DB cleanly', async () => {
  const pool = createMockPgPool();
  const variantId = 57015167025457;

  await assert.rejects(
    () =>
      reserveOrder(pool, {
        items: [{ variantId, quantity: 1 }],
        customer: { ...VALID_CUSTOMER, email: 'not-an-email' },
      }),
    (err) => err instanceof CommerceError && err.status === 400 && err.code === 'INVALID_CUSTOMER_EMAIL'
  );

  // Tampered client price fields are ignored in favor of DB variant price_cents
  const created = await reserveOrder(pool, {
    items: [{ variantId, quantity: 1, priceCents: 1 }],
    totalCents: 1,
    customer: VALID_CUSTOMER,
  });
  assert.equal(created.subtotalCents, 14900);
  assert.equal(created.totalCents, 16700);

  await assert.rejects(
    () =>
      reserveOrder(null, {
        items: [{ variantId, quantity: 1 }],
        customer: VALID_CUSTOMER,
      }),
    (err) => err instanceof CommerceError && err.status === 503 && err.code === 'DATABASE_NOT_CONFIGURED'
  );
});

test('store-config, products, and looks queries work against fallback and filter/sort accurately', async () => {
  const cfg = await getStoreConfig(null);
  assert.equal(cfg.brandName, 'Maison Atelier');
  assert.equal(cfg.freeShippingThresholdCents, 25000);
  assert.equal(cfg.fullLookDiscountRate, 0.1);

  const productsPage = await listProducts(null, {
    edition: 'women',
    category: 'footwear',
    sort: 'price-asc',
    page: 1,
    limit: 2,
  });
  assert.equal(productsPage.pagination.limit, 2);
  assert.equal(productsPage.items.length, 2);
  assert.ok(productsPage.items.every((p) => p.edition === 'women' && p.filterGroup === 'footwear'));

  const looksRes = await listLooks(null, { edition: 'men', type: 'runway' });
  assert.equal(looksRes.looks.length, 6);
  assert.ok(looksRes.looks.every((l) => l.edition === 'men' && l.pins.length >= 3));
});

test('seedDatabase and resetDemoData run idempotently against migration + demo purge SQL flow', async () => {
  const executed = [];
  const fakePool = {
    async connect() {
      return {
        async query(sql, params = []) {
          const text = sql.replace(/\s+/g, ' ').trim();
          executed.push(text);
          if (text === 'SELECT filename FROM schema_migrations') {
            return { rows: [{ filename: '001_init_commerce_schema.sql' }], rowCount: 1 };
          }
          if (text.includes('SELECT COUNT(*)::int AS cnt FROM order_items')) {
            return { rows: [{ cnt: 0 }], rowCount: 1 };
          }
          if (text.startsWith('INSERT INTO looks')) {
            return { rows: [{ id: 101 }], rowCount: 1 };
          }
          if (text.startsWith('DELETE FROM')) {
            return { rows: [{ id: 1 }], rowCount: params.length + 1 };
          }
          return { rows: [], rowCount: 1 };
        },
        release() {},
      };
    },
  };

  const seedSummary = await seedDatabase(fakePool, { resetDemo: false });
  assert.equal(seedSummary.purged, false);
  assert.equal(seedSummary.productsSeeded, 27);
  assert.equal(seedSummary.variantsSeeded, 128);
  assert.equal(seedSummary.looksSeeded, 14);
  assert.ok(executed.some((s) => s.includes('ON CONFLICT (id) DO UPDATE SET')));

  const resetSummary = await resetDemoData(fakePool);
  assert.equal(resetSummary.purged, true);
  assert.ok(executed.some((s) => s.includes('DELETE FROM products WHERE is_demo = TRUE')));
});

test('REST API router handles GET endpoints, POST /orders/reserve, and 404 routes over HTTP', async () => {
  const pool = createMockPgPool();
  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter({ getPoolFn: () => pool }));

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const cfgRes = await fetch(`${baseUrl}/store-config`);
    assert.equal(cfgRes.status, 200);
    const cfgJson = await cfgRes.json();
    assert.equal(cfgJson.brandName, 'Maison Atelier');
    assert.equal(cfgJson.source, 'database');

    const prodRes = await fetch(`${baseUrl}/products?edition=men&category=footwear&page=1&limit=2`);
    assert.equal(prodRes.status, 200);
    const prodJson = await prodRes.json();
    assert.equal(prodJson.items.length, 2);

    const looksRes = await fetch(`${baseUrl}/looks?edition=women&type=runway`);
    assert.equal(looksRes.status, 200);
    const looksJson = await looksRes.json();
    assert.equal(looksJson.looks.length, 6);

    const reserveRes = await fetch(`${baseUrl}/orders/reserve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ variantId: 57015167025457, quantity: 1 }],
        customer: VALID_CUSTOMER,
      }),
    });
    assert.equal(reserveRes.status, 201);
    const reserveJson = await reserveRes.json();
    assert.equal(reserveJson.orderNumber, 'ATL-1001');
    assert.equal(reserveJson.totalCents, 16700);

    const badRes = await fetch(`${baseUrl}/orders/reserve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [], customer: VALID_CUSTOMER }),
    });
    assert.equal(badRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/missing`);
    assert.equal(missingRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
