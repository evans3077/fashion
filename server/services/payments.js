import crypto from 'node:crypto';
import Stripe from 'stripe';
import { withTransaction } from '../../db/pool.js';
import { buildDemoSeedPayload } from '../../db/seed.js';
import { FREE_SHIPPING_THRESHOLD, FULL_LOOK_DISCOUNT_RATE } from '../../public/catalog.js';
import {
  CommerceError,
  computeAuthoritativeBundleDiscountCents,
  getRuntimeCheckoutFlags,
  isDemoMode,
  validateOrderInput,
} from './commerce.js';
import { recordAuditLog } from './audit.js';
import { getSharedDemoAccountStore } from './demo-store.js';

let cachedStripeKey = null;
let cachedStripeClient = null;

export function getStripeClient(env = process.env) {
  const secretKey = typeof env?.STRIPE_SECRET_KEY === 'string' ? env.STRIPE_SECRET_KEY.trim() : '';
  if (!secretKey) return null;
  if (!cachedStripeClient || cachedStripeKey !== secretKey) {
    cachedStripeKey = secretKey;
    cachedStripeClient = new Stripe(secretKey);
  }
  return cachedStripeClient;
}

function resolveIdempotencyKey(headerKey, bodyKey) {
  const candidate =
    typeof headerKey === 'string' && headerKey.trim()
      ? headerKey.trim()
      : typeof bodyKey === 'string' && bodyKey.trim()
        ? bodyKey.trim()
        : '';
  if (candidate && /^[A-Za-z0-9_.:-]{8,128}$/.test(candidate)) {
    return candidate;
  }
  return `atelier-pi-${crypto.randomUUID()}`;
}

export async function createCheckoutIntent({
  pool,
  stripeClient = null,
  env = process.env,
  payload,
  headerIdempotencyKey = null,
  userId = null,
  demoStore = null,
} = {}) {
  const validated = validateOrderInput(payload, { requireCustomer: false });
  const demoMode = isDemoMode(env);
  const flags = getRuntimeCheckoutFlags(env);
  const idempotencyKey = resolveIdempotencyKey(headerIdempotencyKey, payload?.idempotencyKey);

  if (!demoMode) {
    if (!pool) {
      throw new CommerceError(
        503,
        'DATABASE_NOT_CONFIGURED',
        'Live checkout requires a configured PostgreSQL DATABASE_URL.'
      );
    }
    const stripe = stripeClient || getStripeClient(env);
    if (!stripe || !flags.stripePublishableKey) {
      throw new CommerceError(
        503,
        'STRIPE_NOT_CONFIGURED',
        'Live checkout requires STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY when DEMO_MODE=false.'
      );
    }
  }

  // Safe local preview when DEMO_MODE=true and PostgreSQL is not yet connected
  if (demoMode && !pool) {
    const demo = buildDemoSeedPayload();
    const variantsById = new Map(demo.variants.map((v) => [Number(v.id), v]));
    const productsById = new Map(demo.products.map((p) => [p.id, p]));

    const missingIds = validated.sortedVariantIds.filter((id) => !variantsById.has(id));
    if (missingIds.length > 0) {
      throw new CommerceError(400, 'UNKNOWN_VARIANT', `Unknown product variant ID(s): ${missingIds.join(', ')}.`, {
        missingVariantIds: missingIds,
      });
    }

    let subtotalCents = 0;
    const orderLines = validated.mergedLines.map((line) => {
      const v = variantsById.get(line.variantId);
      const p = productsById.get(v.productId);
      const lineTotalCents = v.priceCents * line.quantity;
      subtotalCents += lineTotalCents;
      return {
        productId: v.productId,
        variantId: line.variantId,
        sku: v.sku,
        productName: p?.name || v.productId,
        size: v.size,
        colorway: line.colorway || v.colorway || 'Default',
        quantity: line.quantity,
        unitPriceCents: v.priceCents,
        lineTotalCents,
      };
    });

    const runwayLooks = demo.looks
      .filter((l) => l.lookType === 'runway')
      .map((l) => ({
        slug: l.slug,
        name: l.name,
        edition: l.edition,
        productIds: l.pins.map((pin) => pin.productId),
      }));

    const discountRate = demo.storeSettings.fullLookDiscountRate;
    const { discountCents, matchedLooks } = computeAuthoritativeBundleDiscountCents({
      lineItems: orderLines,
      looks: runwayLooks,
      discountRate,
      preferredLookSlug: validated.bundleLookSlug,
    });

    const afterDiscountCents = Math.max(0, subtotalCents - discountCents);
    const thresholdCents = demo.storeSettings.freeShippingThresholdCents;
    const shippingCents = afterDiscountCents >= thresholdCents ? 0 : demo.storeSettings.shippingFeeCents;
    const taxCents = Math.round(afterDiscountCents * demo.storeSettings.taxRate);
    const totalCents = afterDiscountCents + shippingCents + taxCents;

    const store = demoStore || getSharedDemoAccountStore();
    const demoOrderNumber = `ATL-DEMO-${store.nextOrderSeq++}`;
    const demoOrderRecord = {
      id: store.nextOrderId++,
      userId: Number.isSafeInteger(Number(userId)) ? Number(userId) : null,
      orderNumber: demoOrderNumber,
      paymentStatus: 'paid',
      fulfillmentStatus: 'unfulfilled',
      currency: demo.storeSettings.currency,
      subtotalCents,
      discountCents,
      shippingCents,
      taxCents,
      totalCents,
      customer: validated.customer,
      matchedLooks,
      isDemo: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: orderLines,
    };
    store.orders.unshift(demoOrderRecord);
    if (store.orders.length > 250) store.orders.length = 250;

    return {
      mode: 'demo',
      demoMode: true,
      label: 'Demo Checkout — No Real Charge',
      clientSecret: null,
      paymentIntentId: null,
      publishableKey: '',
      orderId: demoOrderRecord.id,
      orderNumber: demoOrderNumber,
      idempotencyKey,
      pricing: {
        currency: demo.storeSettings.currency,
        subtotalCents,
        discountCents,
        shippingCents,
        taxCents,
        totalCents,
        discountRate,
        freeShippingThresholdCents: thresholdCents,
        matchedLooks,
      },
      items: orderLines,
      customer: validated.customer,
    };
  }

  const stripe = demoMode ? null : stripeClient || getStripeClient(env);

  return withTransaction(pool, async (client) => {
    const existingRes = await client.query(
      `SELECT id, order_number, payment_status, currency, subtotal_cents,
              discount_cents, shipping_cents, tax_cents, total_cents,
              matched_looks, stripe_payment_intent_id
       FROM orders
       WHERE idempotency_key = $1
       LIMIT 1`,
      [idempotencyKey]
    );

    if (existingRes.rowCount > 0) {
      const existing = existingRes.rows[0];
      if (!demoMode && existing.stripe_payment_intent_id && stripe) {
        const pi = await stripe.paymentIntents.retrieve(existing.stripe_payment_intent_id);
        return {
          mode: 'stripe',
          demoMode: false,
          reused: true,
          clientSecret: pi.client_secret,
          paymentIntentId: pi.id,
          publishableKey: flags.stripePublishableKey,
          orderId: Number(existing.id),
          orderNumber: existing.order_number,
          idempotencyKey,
          pricing: {
            currency: existing.currency,
            subtotalCents: Number(existing.subtotal_cents),
            discountCents: Number(existing.discount_cents),
            shippingCents: Number(existing.shipping_cents),
            taxCents: Number(existing.tax_cents),
            totalCents: Number(existing.total_cents),
            matchedLooks: Array.isArray(existing.matched_looks) ? existing.matched_looks : [],
          },
        };
      }

      if (demoMode) {
        return {
          mode: 'demo',
          demoMode: true,
          reused: true,
          label: 'Demo Checkout — No Real Charge',
          clientSecret: null,
          paymentIntentId: null,
          publishableKey: '',
          orderId: Number(existing.id),
          orderNumber: existing.order_number,
          idempotencyKey,
          pricing: {
            currency: existing.currency,
            subtotalCents: Number(existing.subtotal_cents),
            discountCents: Number(existing.discount_cents),
            shippingCents: Number(existing.shipping_cents),
            taxCents: Number(existing.tax_cents),
            totalCents: Number(existing.total_cents),
            matchedLooks: Array.isArray(existing.matched_looks) ? existing.matched_looks : [],
          },
        };
      }
    }

    const lockedRes = await client.query(
      `SELECT pv.id, pv.product_id, pv.sku, pv.size, pv.colorway, pv.price_cents,
              pv.stock_qty, pv.reserved_qty, pv.available, pv.is_demo,
              p.name AS product_name
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE pv.id = ANY($1::bigint[])
       ORDER BY pv.id ASC
       FOR UPDATE OF pv`,
      [validated.sortedVariantIds]
    );

    const variantMap = new Map(lockedRes.rows.map((row) => [Number(row.id), row]));
    const missingIds = validated.sortedVariantIds.filter((id) => !variantMap.has(id));
    if (missingIds.length > 0) {
      throw new CommerceError(400, 'UNKNOWN_VARIANT', `Unknown product variant ID(s): ${missingIds.join(', ')}.`, {
        missingVariantIds: missingIds,
      });
    }

    const unavailable = [];
    for (const variantId of validated.sortedVariantIds) {
      const row = variantMap.get(variantId);
      const stockQty = Number(row.stock_qty);
      const reservedQty = Number(row.reserved_qty);
      const availableQty = Math.max(0, stockQty - reservedQty);
      const requestedQty = validated.aggregatedByVariant.get(variantId);
      if (!row.available || availableQty < requestedQty) {
        unavailable.push({
          variantId,
          sku: row.sku,
          productId: row.product_id,
          productName: row.product_name,
          size: row.size,
          requestedQty,
          availableQty,
          active: Boolean(row.available),
        });
      }
    }

    if (unavailable.length > 0) {
      throw new CommerceError(
        409,
        'INSUFFICIENT_STOCK',
        'One or more selected variants no longer have sufficient available stock.',
        { unavailable }
      );
    }

    const settingsRes = await client.query(
      `SELECT currency, free_shipping_threshold, shipping_fee_cents,
              full_look_discount_rate, tax_rate
       FROM store_settings
       WHERE id = 1
       LIMIT 1`
    );

    const settingsRow = settingsRes.rows[0] || {};
    const currency = settingsRow.currency || 'USD';
    const freeShippingThresholdCents = Number.isFinite(Number(settingsRow.free_shipping_threshold))
      ? Number(settingsRow.free_shipping_threshold)
      : Math.round(Number(FREE_SHIPPING_THRESHOLD || 250) * 100);
    const shippingFeeCents = Number.isFinite(Number(settingsRow.shipping_fee_cents))
      ? Number(settingsRow.shipping_fee_cents)
      : 1800;
    const discountRate = Number.isFinite(Number(settingsRow.full_look_discount_rate))
      ? Number(settingsRow.full_look_discount_rate)
      : Number(FULL_LOOK_DISCOUNT_RATE || 0.1);
    const taxRate = Number.isFinite(Number(settingsRow.tax_rate)) ? Number(settingsRow.tax_rate) : 0;

    const looksRes = await client.query(
      `SELECT l.id, l.slug, l.name, l.edition, lp.product_id
       FROM looks l
       JOIN look_pins lp ON lp.look_id = l.id
       WHERE l.look_type = 'runway'
       ORDER BY l.sort_order ASC, lp.sort_order ASC, lp.pin_number ASC`
    );

    const looksMap = new Map();
    for (const row of looksRes.rows) {
      if (!looksMap.has(row.id)) {
        looksMap.set(row.id, {
          id: row.id,
          slug: row.slug,
          name: row.name,
          edition: row.edition,
          productIds: [],
        });
      }
      looksMap.get(row.id).productIds.push(row.product_id);
    }

    let subtotalCents = 0;
    let isDemoOrder = demoMode;
    const orderLines = validated.mergedLines.map((line) => {
      const variantRow = variantMap.get(line.variantId);
      const unitPriceCents = Number(variantRow.price_cents);
      const lineTotalCents = unitPriceCents * line.quantity;
      subtotalCents += lineTotalCents;
      if (variantRow.is_demo) isDemoOrder = true;
      return {
        productId: variantRow.product_id,
        variantId: line.variantId,
        sku: variantRow.sku,
        productName: variantRow.product_name,
        size: variantRow.size,
        colorway: line.colorway || variantRow.colorway || 'Default',
        quantity: line.quantity,
        unitPriceCents,
        lineTotalCents,
      };
    });

    const { discountCents, matchedLooks } = computeAuthoritativeBundleDiscountCents({
      lineItems: orderLines,
      looks: Array.from(looksMap.values()),
      discountRate,
      preferredLookSlug: validated.bundleLookSlug,
    });

    const afterDiscountCents = Math.max(0, subtotalCents - discountCents);
    const shippingCents = afterDiscountCents >= freeShippingThresholdCents ? 0 : shippingFeeCents;
    const taxCents = Math.round(afterDiscountCents * taxRate);
    const totalCents = afterDiscountCents + shippingCents + taxCents;

    if (!demoMode && totalCents < 50) {
      throw new CommerceError(400, 'AMOUNT_TOO_SMALL', 'Minimum Stripe checkout total is 50 minor currency units.');
    }

    for (const variantId of validated.sortedVariantIds) {
      const reserveQty = validated.aggregatedByVariant.get(variantId);
      await client.query(
        `UPDATE product_variants
         SET reserved_qty = reserved_qty + $1,
             updated_at = NOW()
         WHERE id = $2`,
        [reserveQty, variantId]
      );
    }

    const seqRes = await client.query(`SELECT 'ATL-' || nextval('orders_number_seq')::text AS order_number`);
    const orderNumber = seqRes.rows[0].order_number;

    const orderRes = await client.query(
      `INSERT INTO orders (
        order_number, payment_status, fulfillment_status, currency,
        subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
        customer_name, customer_email, shipping_address, shipping_city,
        shipping_postal, shipping_country, matched_looks, notes, is_demo,
        idempotency_key, bundle_look_slug, expires_at, user_id
      )
      VALUES (
        $1, 'pending_payment', 'reserved', $2,
        $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14::jsonb, $15, $16,
        $17, $18, NOW() + INTERVAL '30 minutes', $19
      )
      RETURNING id, order_number, created_at, expires_at`,
      [
        orderNumber,
        currency,
        subtotalCents,
        discountCents,
        shippingCents,
        taxCents,
        totalCents,
        validated.customer.name,
        validated.customer.email,
        validated.customer.address,
        validated.customer.city,
        validated.customer.postal,
        validated.customer.country,
        JSON.stringify(matchedLooks),
        validated.notes,
        isDemoOrder,
        idempotencyKey,
        validated.bundleLookSlug,
        Number.isSafeInteger(Number(userId)) ? Number(userId) : null,
      ]
    );

    const createdOrder = orderRes.rows[0];

    for (const item of orderLines) {
      await client.query(
        `INSERT INTO order_items (
          order_id, product_id, variant_id, sku, product_name,
          size, colorway, quantity, unit_price_cents, line_total_cents
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          createdOrder.id,
          item.productId,
          item.variantId,
          item.sku,
          item.productName,
          item.size,
          item.colorway,
          item.quantity,
          item.unitPriceCents,
          item.lineTotalCents,
        ]
      );
    }

    if (demoMode) {
      return {
        mode: 'demo',
        demoMode: true,
        label: 'Demo Checkout — No Real Charge',
        clientSecret: null,
        paymentIntentId: null,
        publishableKey: '',
        orderId: Number(createdOrder.id),
        orderNumber: createdOrder.order_number,
        idempotencyKey,
        pricing: {
          currency,
          subtotalCents,
          discountCents,
          shippingCents,
          taxCents,
          totalCents,
          discountRate,
          freeShippingThresholdCents,
          matchedLooks,
        },
        items: orderLines,
        customer: validated.customer,
      };
    }

    const piPayload = {
      amount: totalCents,
      currency: currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      metadata: {
        orderId: String(createdOrder.id),
        orderNumber: createdOrder.order_number,
        bundleLookSlug: validated.bundleLookSlug || '',
      },
      ...(validated.customer.email ? { receipt_email: validated.customer.email } : {}),
    };

    const paymentIntent = await stripe.paymentIntents.create(piPayload, { idempotencyKey });

    await client.query(
      `UPDATE orders
       SET stripe_payment_intent_id = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [paymentIntent.id, createdOrder.id]
    );

    return {
      mode: 'stripe',
      demoMode: false,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      publishableKey: flags.stripePublishableKey,
      orderId: Number(createdOrder.id),
      orderNumber: createdOrder.order_number,
      idempotencyKey,
      pricing: {
        currency,
        subtotalCents,
        discountCents,
        shippingCents,
        taxCents,
        totalCents,
        discountRate,
        freeShippingThresholdCents,
        matchedLooks,
      },
      items: orderLines,
      customer: validated.customer,
    };
  });
}

async function lockOrderItemsVariants(client, orderId) {
  const itemsRes = await client.query(
    `SELECT variant_id, SUM(quantity)::int AS qty
     FROM order_items
     WHERE order_id = $1
     GROUP BY variant_id
     ORDER BY variant_id ASC`,
    [orderId]
  );

  const variantIds = itemsRes.rows.map((r) => Number(r.variant_id)).sort((a, b) => a - b);
  if (variantIds.length > 0) {
    await client.query(
      `SELECT id
       FROM product_variants
       WHERE id = ANY($1::bigint[])
       ORDER BY id ASC
       FOR UPDATE`,
      [variantIds]
    );
  }
  return itemsRes.rows;
}

export async function handleStripeWebhook({
  pool,
  stripeClient = null,
  env = process.env,
  rawBody,
  signature,
} = {}) {
  const webhookSecret = typeof env?.STRIPE_WEBHOOK_SECRET === 'string' ? env.STRIPE_WEBHOOK_SECRET.trim() : '';
  const stripe = stripeClient || getStripeClient(env) || new Stripe('sk_webhook_verify_only');

  if (!webhookSecret) {
    throw new CommerceError(500, 'WEBHOOK_SECRET_NOT_CONFIGURED', 'STRIPE_WEBHOOK_SECRET is not configured.');
  }
  if (!signature || typeof signature !== 'string') {
    throw new CommerceError(400, 'MISSING_WEBHOOK_SIGNATURE', 'Missing Stripe-Signature header.');
  }
  if (!rawBody || (typeof rawBody !== 'string' && !Buffer.isBuffer(rawBody))) {
    throw new CommerceError(400, 'INVALID_WEBHOOK_BODY', 'Webhook requires raw request body buffer.');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    throw new CommerceError(400, 'INVALID_WEBHOOK_SIGNATURE', `Webhook signature verification failed: ${err.message}`);
  }

  if (!pool) {
    throw new CommerceError(503, 'DATABASE_NOT_CONFIGURED', 'Webhook processing requires PostgreSQL DATABASE_URL.');
  }

  return withTransaction(pool, async (client) => {
    const ledgerRes = await client.query(
      `INSERT INTO webhook_events (event_id, event_type, payload)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (event_id) DO NOTHING
       RETURNING id`,
      [event.id, event.type, JSON.stringify(event)]
    );

    if (ledgerRes.rowCount === 0) {
      return {
        received: true,
        duplicate: true,
        eventId: event.id,
        eventType: event.type,
      };
    }

    const obj = event.data?.object || {};

    if (event.type === 'payment_intent.succeeded') {
      const piId = obj.id || null;
      const metaOrderId = Number.parseInt(String(obj.metadata?.orderId || ''), 10);
      const chargeId =
        typeof obj.latest_charge === 'string' ? obj.latest_charge : obj.latest_charge?.id || null;

      const orderRes = await client.query(
        `SELECT id, order_number, payment_status, stock_committed, stock_released
         FROM orders
         WHERE stripe_payment_intent_id = $1
            OR ($2::bigint IS NOT NULL AND id = $2::bigint)
         ORDER BY (stripe_payment_intent_id = $1) DESC
         LIMIT 1
         FOR UPDATE`,
        [piId, Number.isSafeInteger(metaOrderId) ? metaOrderId : null]
      );

      if (orderRes.rowCount === 0) {
        return {
          received: true,
          duplicate: false,
          handled: false,
          reason: 'ORDER_NOT_FOUND',
          eventId: event.id,
          eventType: event.type,
        };
      }

      const order = orderRes.rows[0];
      if (!order.stock_committed && !order.stock_released) {
        const lineAggs = await lockOrderItemsVariants(client, order.id);
        for (const item of lineAggs) {
          await client.query(
            `UPDATE product_variants
             SET stock_qty = GREATEST(0, stock_qty - $1),
                 reserved_qty = GREATEST(0, reserved_qty - $1),
                 updated_at = NOW()
             WHERE id = $2`,
            [Number(item.qty), Number(item.variant_id)]
          );
        }
      }

      await client.query(
        `UPDATE orders
         SET payment_status = 'paid',
             fulfillment_status = CASE WHEN fulfillment_status = 'reserved' THEN 'unfulfilled' ELSE fulfillment_status END,
             stock_committed = TRUE,
             stripe_charge_id = COALESCE($1, stripe_charge_id),
             stripe_payment_intent_id = COALESCE(stripe_payment_intent_id, $2),
             updated_at = NOW()
         WHERE id = $3`,
        [chargeId, piId, order.id]
      );

      await recordAuditLog(client, {
        actorRole: 'stripe_webhook',
        action: 'webhook.payment_intent.succeeded',
        entityType: 'order',
        entityId: order.order_number,
        previousState: { paymentStatus: order.payment_status },
        newState: { paymentStatus: 'paid' },
        metadata: { eventId: event.id, paymentIntentId: piId, chargeId },
      });

      return {
        received: true,
        duplicate: false,
        handled: true,
        eventId: event.id,
        eventType: event.type,
        orderNumber: order.order_number,
        paymentStatus: 'paid',
      };
    }

    if (event.type === 'payment_intent.payment_failed') {
      const piId = obj.id || null;
      const metaOrderId = Number.parseInt(String(obj.metadata?.orderId || ''), 10);

      const orderRes = await client.query(
        `SELECT id, order_number, payment_status, stock_committed, stock_released
         FROM orders
         WHERE stripe_payment_intent_id = $1
            OR ($2::bigint IS NOT NULL AND id = $2::bigint)
         ORDER BY (stripe_payment_intent_id = $1) DESC
         LIMIT 1
         FOR UPDATE`,
        [piId, Number.isSafeInteger(metaOrderId) ? metaOrderId : null]
      );

      if (orderRes.rowCount === 0) {
        return {
          received: true,
          duplicate: false,
          handled: false,
          reason: 'ORDER_NOT_FOUND',
          eventId: event.id,
          eventType: event.type,
        };
      }

      const order = orderRes.rows[0];
      if (!order.stock_committed && !order.stock_released) {
        const lineAggs = await lockOrderItemsVariants(client, order.id);
        for (const item of lineAggs) {
          await client.query(
            `UPDATE product_variants
             SET reserved_qty = GREATEST(0, reserved_qty - $1),
                 updated_at = NOW()
             WHERE id = $2`,
            [Number(item.qty), Number(item.variant_id)]
          );
        }
      }

      await client.query(
        `UPDATE orders
         SET payment_status = 'failed',
             fulfillment_status = 'cancelled',
             stock_released = TRUE,
             updated_at = NOW()
         WHERE id = $1`,
        [order.id]
      );

      await recordAuditLog(client, {
        actorRole: 'stripe_webhook',
        action: 'webhook.payment_intent.payment_failed',
        entityType: 'order',
        entityId: order.order_number,
        previousState: { paymentStatus: order.payment_status },
        newState: { paymentStatus: 'failed', fulfillmentStatus: 'cancelled' },
        metadata: { eventId: event.id, paymentIntentId: piId },
      });

      return {
        received: true,
        duplicate: false,
        handled: true,
        eventId: event.id,
        eventType: event.type,
        orderNumber: order.order_number,
        paymentStatus: 'failed',
      };
    }

    if (event.type === 'charge.refunded') {
      const chargeId = obj.id || null;
      const piId =
        typeof obj.payment_intent === 'string' ? obj.payment_intent : obj.payment_intent?.id || null;

      const orderRes = await client.query(
        `SELECT id, order_number, payment_status
         FROM orders
         WHERE ($1::text IS NOT NULL AND stripe_charge_id = $1::text)
            OR ($2::text IS NOT NULL AND stripe_payment_intent_id = $2::text)
         LIMIT 1
         FOR UPDATE`,
        [chargeId, piId]
      );

      if (orderRes.rowCount === 0) {
        return {
          received: true,
          duplicate: false,
          handled: false,
          reason: 'ORDER_NOT_FOUND',
          eventId: event.id,
          eventType: event.type,
        };
      }

      const order = orderRes.rows[0];
      await client.query(
        `UPDATE orders
         SET payment_status = 'refunded',
             fulfillment_status = CASE WHEN fulfillment_status IN ('reserved', 'unfulfilled') THEN 'cancelled' ELSE fulfillment_status END,
             stripe_charge_id = COALESCE($1, stripe_charge_id),
             updated_at = NOW()
         WHERE id = $2`,
        [chargeId, order.id]
      );

      await recordAuditLog(client, {
        actorRole: 'stripe_webhook',
        action: 'webhook.charge.refunded',
        entityType: 'order',
        entityId: order.order_number,
        previousState: { paymentStatus: order.payment_status },
        newState: { paymentStatus: 'refunded' },
        metadata: { eventId: event.id, chargeId, paymentIntentId: piId },
      });

      return {
        received: true,
        duplicate: false,
        handled: true,
        eventId: event.id,
        eventType: event.type,
        orderNumber: order.order_number,
        paymentStatus: 'refunded',
      };
    }

    return {
      received: true,
      duplicate: false,
      handled: false,
      eventId: event.id,
      eventType: event.type,
    };
  });
}
