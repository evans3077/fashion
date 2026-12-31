import { withTransaction } from '../../db/pool.js';
import { buildDemoSeedPayload } from '../../db/seed.js';
import { CommerceError, isDemoMode } from './commerce.js';
import { getSharedDemoAccountStore } from './demo-store.js';
import { extractRequestActorMeta, recordAuditLog } from './audit.js';

const VALID_FULFILLMENT_STATUSES = new Set([
  'unfulfilled',
  'reserved',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
]);

let cachedSeedSet = null;
function getCatalogValidationSets() {
  if (!cachedSeedSet) {
    const seed = buildDemoSeedPayload();
    cachedSeedSet = {
      productIds: new Set(seed.products.map((p) => p.id)),
      lookSlugs: new Set(seed.looks.map((l) => l.slug)),
    };
  }
  return cachedSeedSet;
}

function assertAccountStorage(pool, env) {
  if (!pool && !isDemoMode(env)) {
    throw new CommerceError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'Customer account persistence requires a configured PostgreSQL DATABASE_URL.'
    );
  }
}

export async function getWishlist(pool, userId, { demoStore = null, env = process.env } = {}) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const list = store.wishlistsByUserId.get(uid) || [];
    return { productIds: list.map((entry) => entry.productId), items: list.slice() };
  }

  const res = await pool.query(
    `SELECT w.product_id, w.created_at
     FROM user_wishlist_items w
     WHERE w.user_id = $1
     ORDER BY w.created_at DESC, w.id DESC`,
    [uid]
  );
  return {
    productIds: res.rows.map((r) => r.product_id),
    items: res.rows.map((r) => ({ productId: r.product_id, createdAt: r.created_at })),
  };
}

export async function addWishlistItem(
  pool,
  userId,
  productId,
  { demoStore = null, env = process.env } = {}
) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  const pid = typeof productId === 'string' ? productId.trim() : '';
  if (!pid || pid.length > 120) {
    throw new CommerceError(400, 'INVALID_PRODUCT_ID', 'A valid productId is required.');
  }

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    if (!store.productIds.has(pid)) {
      throw new CommerceError(404, 'PRODUCT_NOT_FOUND', `Unknown product: ${pid}.`);
    }
    const current = store.wishlistsByUserId.get(uid) || [];
    if (!current.some((entry) => entry.productId === pid)) {
      current.unshift({ productId: pid, createdAt: new Date().toISOString() });
      store.wishlistsByUserId.set(uid, current.slice(0, 60));
    }
    return getWishlist(null, uid, { demoStore: store, env });
  }

  const prodCheck = await pool.query('SELECT id FROM products WHERE id = $1 LIMIT 1', [pid]);
  if (prodCheck.rowCount === 0) {
    throw new CommerceError(404, 'PRODUCT_NOT_FOUND', `Unknown product: ${pid}.`);
  }

  await pool.query(
    `INSERT INTO user_wishlist_items (user_id, product_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, product_id) DO NOTHING`,
    [uid, pid]
  );

  return getWishlist(pool, uid, { env });
}

export async function removeWishlistItem(
  pool,
  userId,
  productId,
  { demoStore = null, env = process.env } = {}
) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  const pid = typeof productId === 'string' ? productId.trim() : '';

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const current = store.wishlistsByUserId.get(uid) || [];
    store.wishlistsByUserId.set(
      uid,
      current.filter((entry) => entry.productId !== pid)
    );
    return getWishlist(null, uid, { demoStore: store, env });
  }

  await pool.query(
    `DELETE FROM user_wishlist_items
     WHERE user_id = $1 AND product_id = $2`,
    [uid, pid]
  );
  return getWishlist(pool, uid, { env });
}

export async function getSavedLooks(pool, userId, { demoStore = null, env = process.env } = {}) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const list = store.savedLooksByUserId.get(uid) || [];
    return { lookSlugs: list.map((entry) => entry.lookSlug), items: list.slice() };
  }

  const res = await pool.query(
    `SELECT look_slug, created_at
     FROM user_saved_looks
     WHERE user_id = $1
     ORDER BY created_at DESC, id DESC`,
    [uid]
  );
  return {
    lookSlugs: res.rows.map((r) => r.look_slug),
    items: res.rows.map((r) => ({ lookSlug: r.look_slug, createdAt: r.created_at })),
  };
}

export async function addSavedLook(
  pool,
  userId,
  lookSlug,
  { demoStore = null, env = process.env } = {}
) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  const slug = typeof lookSlug === 'string' ? lookSlug.trim().toLowerCase() : '';
  if (!slug || slug.length > 120) {
    throw new CommerceError(400, 'INVALID_LOOK_SLUG', 'A valid lookSlug is required.');
  }

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    if (!store.lookSlugs.has(slug)) {
      throw new CommerceError(404, 'LOOK_NOT_FOUND', `Unknown look: ${slug}.`);
    }
    const current = store.savedLooksByUserId.get(uid) || [];
    if (!current.some((entry) => entry.lookSlug === slug)) {
      current.unshift({ lookSlug: slug, createdAt: new Date().toISOString() });
      store.savedLooksByUserId.set(uid, current.slice(0, 24));
    }
    return getSavedLooks(null, uid, { demoStore: store, env });
  }

  const lookCheck = await pool.query('SELECT slug FROM looks WHERE slug = $1 LIMIT 1', [slug]);
  if (lookCheck.rowCount === 0 && !getCatalogValidationSets().lookSlugs.has(slug)) {
    throw new CommerceError(404, 'LOOK_NOT_FOUND', `Unknown look: ${slug}.`);
  }

  await pool.query(
    `INSERT INTO user_saved_looks (user_id, look_slug)
     VALUES ($1, $2)
     ON CONFLICT (user_id, look_slug) DO NOTHING`,
    [uid, slug]
  );
  return getSavedLooks(pool, uid, { env });
}

export async function removeSavedLook(
  pool,
  userId,
  lookSlug,
  { demoStore = null, env = process.env } = {}
) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  const slug = typeof lookSlug === 'string' ? lookSlug.trim().toLowerCase() : '';

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const current = store.savedLooksByUserId.get(uid) || [];
    store.savedLooksByUserId.set(
      uid,
      current.filter((entry) => entry.lookSlug !== slug)
    );
    return getSavedLooks(null, uid, { demoStore: store, env });
  }

  await pool.query(
    `DELETE FROM user_saved_looks
     WHERE user_id = $1 AND look_slug = $2`,
    [uid, slug]
  );
  return getSavedLooks(pool, uid, { env });
}

export async function mergeGuestAccountState(
  pool,
  user,
  guestData = {},
  { demoStore = null, env = process.env } = {}
) {
  assertAccountStorage(pool, env);
  const uid = Number(user.id);
  const rawWishlist = Array.isArray(guestData?.wishlistProductIds)
    ? guestData.wishlistProductIds.filter((id) => typeof id === 'string').map((id) => id.trim()).slice(0, 60)
    : [];
  const rawLooks = Array.isArray(guestData?.savedLookSlugs)
    ? guestData.savedLookSlugs.filter((s) => typeof s === 'string').map((s) => s.trim().toLowerCase()).slice(0, 24)
    : [];
  const rawOrderNums = Array.isArray(guestData?.guestOrderNumbers)
    ? guestData.guestOrderNumbers.filter((n) => typeof n === 'string').map((n) => n.trim()).slice(0, 20)
    : [];

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const wList = store.wishlistsByUserId.get(uid) || [];
    for (const pid of rawWishlist) {
      if (store.productIds.has(pid) && !wList.some((w) => w.productId === pid)) {
        wList.push({ productId: pid, createdAt: new Date().toISOString() });
      }
    }
    store.wishlistsByUserId.set(uid, wList.slice(0, 60));

    const lList = store.savedLooksByUserId.get(uid) || [];
    for (const slug of rawLooks) {
      if (store.lookSlugs.has(slug) && !lList.some((l) => l.lookSlug === slug)) {
        lList.push({ lookSlug: slug, createdAt: new Date().toISOString() });
      }
    }
    store.savedLooksByUserId.set(uid, lList.slice(0, 24));

    if (rawOrderNums.length > 0 && user.email) {
      const orderNumSet = new Set(rawOrderNums);
      for (const ord of store.orders) {
        if (
          orderNumSet.has(ord.orderNumber) &&
          ord.userId == null &&
          String(ord.customer?.email || '').toLowerCase() === user.email.toLowerCase()
        ) {
          ord.userId = uid;
        }
      }
    }

    const [wishlist, savedLooks] = await Promise.all([
      getWishlist(null, uid, { demoStore: store, env }),
      getSavedLooks(null, uid, { demoStore: store, env }),
    ]);
    return { wishlistProductIds: wishlist.productIds, savedLookSlugs: savedLooks.lookSlugs };
  }

  return withTransaction(pool, async (client) => {
    if (rawWishlist.length > 0) {
      const validProds = await client.query('SELECT id FROM products WHERE id = ANY($1::text[])', [rawWishlist]);
      for (const row of validProds.rows) {
        await client.query(
          `INSERT INTO user_wishlist_items (user_id, product_id)
           VALUES ($1, $2)
           ON CONFLICT (user_id, product_id) DO NOTHING`,
          [uid, row.id]
        );
      }
    }

    if (rawLooks.length > 0) {
      const { lookSlugs } = getCatalogValidationSets();
      const dbLooks = await client.query('SELECT slug FROM looks WHERE slug = ANY($1::text[])', [rawLooks]);
      const validSlugSet = new Set([...dbLooks.rows.map((r) => r.slug), ...lookSlugs]);
      for (const slug of rawLooks) {
        if (validSlugSet.has(slug)) {
          await client.query(
            `INSERT INTO user_saved_looks (user_id, look_slug)
             VALUES ($1, $2)
             ON CONFLICT (user_id, look_slug) DO NOTHING`,
            [uid, slug]
          );
        }
      }
    }

    // Bind anonymous guest orders created with matching email address during the same browser session
    if (rawOrderNums.length > 0 && user.email) {
      await client.query(
        `UPDATE orders
         SET user_id = $1, updated_at = NOW()
         WHERE user_id IS NULL
           AND order_number = ANY($2::text[])
           AND LOWER(customer_email) = LOWER($3)`,
        [uid, rawOrderNums, user.email]
      );
    }

    const [wRes, lRes] = await Promise.all([
      client.query(
        `SELECT product_id FROM user_wishlist_items WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
        [uid]
      ),
      client.query(
        `SELECT look_slug FROM user_saved_looks WHERE user_id = $1 ORDER BY created_at DESC, id DESC`,
        [uid]
      ),
    ]);

    return {
      wishlistProductIds: wRes.rows.map((r) => r.product_id),
      savedLookSlugs: lRes.rows.map((r) => r.look_slug),
    };
  });
}

function formatDbOrderRow(row, items = []) {
  return {
    id: Number(row.id),
    userId: row.user_id == null ? null : Number(row.user_id),
    orderNumber: row.order_number,
    paymentStatus: row.payment_status,
    fulfillmentStatus: row.fulfillment_status,
    currency: row.currency || 'USD',
    subtotalCents: Number(row.subtotal_cents),
    discountCents: Number(row.discount_cents),
    shippingCents: Number(row.shipping_cents),
    taxCents: Number(row.tax_cents),
    totalCents: Number(row.total_cents),
    customer: {
      name: row.customer_name || '',
      email: row.customer_email || '',
      address: row.shipping_address || '',
      city: row.shipping_city || '',
      postal: row.shipping_postal || '',
      country: row.shipping_country || 'US',
    },
    matchedLooks: Array.isArray(row.matched_looks) ? row.matched_looks : [],
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    items: items.map((it) => ({
      productId: it.product_id,
      variantId: Number(it.variant_id),
      sku: it.sku,
      productName: it.product_name,
      size: it.size,
      colorway: it.colorway,
      quantity: Number(it.quantity),
      unitPriceCents: Number(it.unit_price_cents),
      lineTotalCents: Number(it.line_total_cents),
    })),
  };
}

export async function listUserOrders(pool, userId, { demoStore = null, env = process.env } = {}) {
  assertAccountStorage(pool, env);
  const uid = Number(userId);
  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    return store.orders.filter((o) => Number(o.userId) === uid);
  }

  const ordersRes = await pool.query(
    `SELECT id, user_id, order_number, payment_status, fulfillment_status, currency,
            subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
            customer_name, customer_email, shipping_address, shipping_city,
            shipping_postal, shipping_country, matched_looks, is_demo, created_at, updated_at
     FROM orders
     WHERE user_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT 100`,
    [uid]
  );

  if (ordersRes.rowCount === 0) return [];
  const orderIds = ordersRes.rows.map((r) => r.id);
  const itemsRes = await pool.query(
    `SELECT order_id, product_id, variant_id, sku, product_name, size, colorway,
            quantity, unit_price_cents, line_total_cents
     FROM order_items
     WHERE order_id = ANY($1::bigint[])
     ORDER BY id ASC`,
    [orderIds]
  );

  const itemsByOrder = new Map();
  for (const it of itemsRes.rows) {
    if (!itemsByOrder.has(it.order_id)) itemsByOrder.set(it.order_id, []);
    itemsByOrder.get(it.order_id).push(it);
  }

  return ordersRes.rows.map((r) => formatDbOrderRow(r, itemsByOrder.get(r.id) || []));
}

export async function getUserOrderByNumber(
  pool,
  userId,
  orderNumber,
  { isAdmin = false, demoStore = null, env = process.env } = {}
) {
  assertAccountStorage(pool, env);
  const cleanNum = typeof orderNumber === 'string' ? orderNumber.trim() : '';
  if (!cleanNum) {
    throw new CommerceError(400, 'INVALID_ORDER_NUMBER', 'Order number is required.');
  }

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const order = store.orders.find((o) => o.orderNumber === cleanNum);
    if (!order) {
      throw new CommerceError(404, 'ORDER_NOT_FOUND', `Order ${cleanNum} was not found.`);
    }
    if (!isAdmin && Number(order.userId) !== Number(userId)) {
      throw new CommerceError(403, 'FORBIDDEN', 'You do not have permission to view this order.');
    }
    return order;
  }

  const res = await pool.query(
    `SELECT id, user_id, order_number, payment_status, fulfillment_status, currency,
            subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
            customer_name, customer_email, shipping_address, shipping_city,
            shipping_postal, shipping_country, matched_looks, is_demo, created_at, updated_at
     FROM orders
     WHERE order_number = $1
     LIMIT 1`,
    [cleanNum]
  );

  if (res.rowCount === 0) {
    throw new CommerceError(404, 'ORDER_NOT_FOUND', `Order ${cleanNum} was not found.`);
  }
  const row = res.rows[0];
  if (!isAdmin && Number(row.user_id) !== Number(userId)) {
    throw new CommerceError(403, 'FORBIDDEN', 'You do not have permission to view this order.');
  }

  const itemsRes = await pool.query(
    `SELECT product_id, variant_id, sku, product_name, size, colorway,
            quantity, unit_price_cents, line_total_cents
     FROM order_items
     WHERE order_id = $1
     ORDER BY id ASC`,
    [row.id]
  );

  return formatDbOrderRow(row, itemsRes.rows);
}

export async function adminListOrders(pool, { limit = 50, demoStore = null, env = process.env } = {}) {
  assertAccountStorage(pool, env);
  const safeLimit = Math.max(1, Math.min(200, Number.parseInt(String(limit || 50), 10) || 50));

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    return store.orders.slice(0, safeLimit);
  }

  const ordersRes = await pool.query(
    `SELECT id, user_id, order_number, payment_status, fulfillment_status, currency,
            subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
            customer_name, customer_email, shipping_address, shipping_city,
            shipping_postal, shipping_country, matched_looks, is_demo, created_at, updated_at
     FROM orders
     ORDER BY created_at DESC, id DESC
     LIMIT $1`,
    [safeLimit]
  );
  if (ordersRes.rowCount === 0) return [];
  const orderIds = ordersRes.rows.map((r) => r.id);
  const itemsRes = await pool.query(
    `SELECT order_id, product_id, variant_id, sku, product_name, size, colorway,
            quantity, unit_price_cents, line_total_cents
     FROM order_items
     WHERE order_id = ANY($1::bigint[])
     ORDER BY id ASC`,
    [orderIds]
  );
  const itemsByOrder = new Map();
  for (const it of itemsRes.rows) {
    if (!itemsByOrder.has(it.order_id)) itemsByOrder.set(it.order_id, []);
    itemsByOrder.get(it.order_id).push(it);
  }
  return ordersRes.rows.map((r) => formatDbOrderRow(r, itemsByOrder.get(r.id) || []));
}

export async function adminUpdateOrderStatus({
  pool,
  actor,
  orderNumber,
  fulfillmentStatus,
  note = '',
  req = null,
  demoStore = null,
  env = process.env,
} = {}) {
  assertAccountStorage(pool, env);
  const nextStatus = typeof fulfillmentStatus === 'string' ? fulfillmentStatus.trim().toLowerCase() : '';
  if (!VALID_FULFILLMENT_STATUSES.has(nextStatus)) {
    throw new CommerceError(
      400,
      'INVALID_FULFILLMENT_STATUS',
      `fulfillmentStatus must be one of: ${Array.from(VALID_FULFILLMENT_STATUSES).join(', ')}.`
    );
  }
  const cleanNum = typeof orderNumber === 'string' ? orderNumber.trim() : '';
  const { ipAddress, userAgent } = extractRequestActorMeta(req);

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const order = store.orders.find((o) => o.orderNumber === cleanNum);
    if (!order) {
      throw new CommerceError(404, 'ORDER_NOT_FOUND', `Order ${cleanNum} was not found.`);
    }
    const previousState = {
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
    };
    order.fulfillmentStatus = nextStatus;
    order.updatedAt = new Date().toISOString();

    await recordAuditLog(
      null,
      {
        actorUserId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'admin.order.fulfillment_updated',
        entityType: 'order',
        entityId: order.orderNumber,
        previousState,
        newState: { paymentStatus: order.paymentStatus, fulfillmentStatus: order.fulfillmentStatus },
        ipAddress,
        userAgent,
        metadata: note ? { note: String(note).slice(0, 240) } : {},
      },
      { demoStore: store, env }
    );

    return order;
  }

  return withTransaction(pool, async (client) => {
    const existingRes = await client.query(
      `SELECT id, order_number, payment_status, fulfillment_status
       FROM orders
       WHERE order_number = $1
       LIMIT 1
       FOR UPDATE`,
      [cleanNum]
    );
    if (existingRes.rowCount === 0) {
      throw new CommerceError(404, 'ORDER_NOT_FOUND', `Order ${cleanNum} was not found.`);
    }
    const prev = existingRes.rows[0];
    const updRes = await client.query(
      `UPDATE orders
       SET fulfillment_status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, user_id, order_number, payment_status, fulfillment_status, currency,
                 subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
                 customer_name, customer_email, shipping_address, shipping_city,
                 shipping_postal, shipping_country, matched_looks, is_demo, created_at, updated_at`,
      [nextStatus, prev.id]
    );

    await recordAuditLog(client, {
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'admin.order.fulfillment_updated',
      entityType: 'order',
      entityId: prev.order_number,
      previousState: {
        paymentStatus: prev.payment_status,
        fulfillmentStatus: prev.fulfillment_status,
      },
      newState: {
        paymentStatus: prev.payment_status,
        fulfillmentStatus: nextStatus,
      },
      ipAddress,
      userAgent,
      metadata: note ? { note: String(note).slice(0, 240) } : {},
    });

    return formatDbOrderRow(updRes.rows[0], []);
  });
}

export async function adminRefundOrder({
  pool,
  actor,
  orderNumber,
  reason = '',
  req = null,
  demoStore = null,
  env = process.env,
} = {}) {
  assertAccountStorage(pool, env);
  const cleanNum = typeof orderNumber === 'string' ? orderNumber.trim() : '';
  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 240) : '';
  const { ipAddress, userAgent } = extractRequestActorMeta(req);

  if (!pool) {
    const store = demoStore || getSharedDemoAccountStore();
    const order = store.orders.find((o) => o.orderNumber === cleanNum);
    if (!order) {
      throw new CommerceError(404, 'ORDER_NOT_FOUND', `Order ${cleanNum} was not found.`);
    }
    if (order.paymentStatus === 'refunded') {
      throw new CommerceError(409, 'ALREADY_REFUNDED', `Order ${cleanNum} is already marked refunded.`);
    }

    const previousState = {
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
    };
    order.paymentStatus = 'refunded';
    if (order.fulfillmentStatus === 'reserved' || order.fulfillmentStatus === 'unfulfilled') {
      order.fulfillmentStatus = 'cancelled';
    }
    order.updatedAt = new Date().toISOString();

    await recordAuditLog(
      null,
      {
        actorUserId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'admin.order.refunded',
        entityType: 'order',
        entityId: order.orderNumber,
        previousState,
        newState: { paymentStatus: order.paymentStatus, fulfillmentStatus: order.fulfillmentStatus },
        ipAddress,
        userAgent,
        metadata: cleanReason ? { reason: cleanReason } : {},
      },
      { demoStore: store, env }
    );

    return order;
  }

  return withTransaction(pool, async (client) => {
    const existingRes = await client.query(
      `SELECT id, order_number, payment_status, fulfillment_status, stock_committed, stock_released
       FROM orders
       WHERE order_number = $1
       LIMIT 1
       FOR UPDATE`,
      [cleanNum]
    );
    if (existingRes.rowCount === 0) {
      throw new CommerceError(404, 'ORDER_NOT_FOUND', `Order ${cleanNum} was not found.`);
    }
    const prev = existingRes.rows[0];
    if (prev.payment_status === 'refunded') {
      throw new CommerceError(409, 'ALREADY_REFUNDED', `Order ${cleanNum} is already marked refunded.`);
    }

    // Release active reservations if the order was not yet committed
    let releaseFlag = prev.stock_released;
    if (!prev.stock_committed && !prev.stock_released) {
      const itemAgg = await client.query(
        `SELECT variant_id, SUM(quantity)::int AS qty
         FROM order_items
         WHERE order_id = $1
         GROUP BY variant_id
         ORDER BY variant_id ASC`,
        [prev.id]
      );
      for (const row of itemAgg.rows) {
        await client.query(
          `UPDATE product_variants
           SET reserved_qty = GREATEST(0, reserved_qty - $1),
               updated_at = NOW()
           WHERE id = $2`,
          [Number(row.qty), Number(row.variant_id)]
        );
      }
      releaseFlag = true;
    }

    const nextFulfillment =
      prev.fulfillment_status === 'reserved' || prev.fulfillment_status === 'unfulfilled'
        ? 'cancelled'
        : prev.fulfillment_status;

    const updRes = await client.query(
      `UPDATE orders
       SET payment_status = 'refunded',
           fulfillment_status = $1,
           stock_released = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, user_id, order_number, payment_status, fulfillment_status, currency,
                 subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
                 customer_name, customer_email, shipping_address, shipping_city,
                 shipping_postal, shipping_country, matched_looks, is_demo, created_at, updated_at`,
      [nextFulfillment, releaseFlag, prev.id]
    );

    await recordAuditLog(client, {
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'admin.order.refunded',
      entityType: 'order',
      entityId: prev.order_number,
      previousState: {
        paymentStatus: prev.payment_status,
        fulfillmentStatus: prev.fulfillment_status,
      },
      newState: {
        paymentStatus: 'refunded',
        fulfillmentStatus: nextFulfillment,
      },
      ipAddress,
      userAgent,
      metadata: cleanReason ? { reason: cleanReason } : {},
    });

    return formatDbOrderRow(updRes.rows[0], []);
  });
}
