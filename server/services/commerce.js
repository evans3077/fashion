import { buildDemoSeedPayload } from '../../db/seed.js';
import { withTransaction } from '../../db/pool.js';
import { FREE_SHIPPING_THRESHOLD, FULL_LOOK_DISCOUNT_RATE } from '../../public/catalog.js';
import { DEFAULT_THEME_PRESET_ID, getThemePreset } from '../../public/theme-presets.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_EDITIONS = new Set(['women', 'men', 'unisex']);
const SORT_SQL_MAP = {
  featured: 'p.layer_order ASC, p.edition DESC, p.id ASC',
  layer: 'p.layer_order ASC, p.base_price_cents ASC, p.id ASC',
  'price-asc': 'p.base_price_cents ASC, p.layer_order ASC, p.id ASC',
  'price-desc': 'p.base_price_cents DESC, p.layer_order ASC, p.id ASC',
  newest: 'p.created_at DESC, p.id ASC',
};

export class CommerceError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'CommerceError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isDemoMode(env = process.env) {
  const raw = String(env?.DEMO_MODE ?? '').trim().toLowerCase();
  if (raw === 'false' || raw === '0' || raw === 'no') return false;
  if (raw === 'true' || raw === '1' || raw === 'yes') return true;
  return !(typeof env?.STRIPE_SECRET_KEY === 'string' && env.STRIPE_SECRET_KEY.trim().length > 0);
}

export function getRuntimeCheckoutFlags(env = process.env) {
  const demoMode = isDemoMode(env);
  const publishableKey =
    typeof env?.STRIPE_PUBLISHABLE_KEY === 'string' ? env.STRIPE_PUBLISHABLE_KEY.trim() : '';
  const hasSecret = typeof env?.STRIPE_SECRET_KEY === 'string' && env.STRIPE_SECRET_KEY.trim().length > 0;
  return {
    demoMode,
    stripePublishableKey: publishableKey,
    stripeConfigured: Boolean(publishableKey && hasSecret),
  };
}

function getDefaultStoreConfig(env = process.env) {
  const preset = getThemePreset(DEFAULT_THEME_PRESET_ID);
  const thresholdCents = Math.round(Number(FREE_SHIPPING_THRESHOLD || 250) * 100);
  const rate = Number(FULL_LOOK_DISCOUNT_RATE || 0.1);
  const flags = getRuntimeCheckoutFlags(env);
  return {
    brandName: preset.brandName || 'Maison Atelier',
    announcementBar: Array.isArray(preset.announcements) ? preset.announcements.slice() : [],
    currency: 'USD',
    freeShippingThresholdCents: thresholdCents,
    freeShippingThreshold: thresholdCents / 100,
    shippingFeeCents: 1800,
    fullLookDiscountRate: rate,
    taxRate: 0,
    activeThemePreset: preset.id || DEFAULT_THEME_PRESET_ID,
    ...flags,
    source: 'fallback',
  };
}

function normalizeEdition(raw) {
  if (typeof raw !== 'string') return 'all';
  const val = raw.trim().toLowerCase();
  if (!val || val === 'all') return 'all';
  return ALLOWED_EDITIONS.has(val) ? val : null;
}

export async function getStoreConfig(pool, env = process.env) {
  const fallback = getDefaultStoreConfig(env);
  if (!pool) return fallback;

  const res = await pool.query(
    `SELECT brand_name, announcement_bar, currency, free_shipping_threshold,
            shipping_fee_cents, full_look_discount_rate, tax_rate,
            active_theme_preset, updated_at
     FROM store_settings
     WHERE id = 1
     LIMIT 1`
  );

  if (res.rowCount === 0) {
    return fallback;
  }

  const row = res.rows[0];
  const thresholdCents = Number(row.free_shipping_threshold);
  const flags = getRuntimeCheckoutFlags(env);
  return {
    brandName: row.brand_name,
    announcementBar: Array.isArray(row.announcement_bar) ? row.announcement_bar : fallback.announcementBar,
    currency: row.currency || 'USD',
    freeShippingThresholdCents: Number.isFinite(thresholdCents) ? thresholdCents : fallback.freeShippingThresholdCents,
    freeShippingThreshold: (Number.isFinite(thresholdCents) ? thresholdCents : fallback.freeShippingThresholdCents) / 100,
    shippingFeeCents: Number.isFinite(Number(row.shipping_fee_cents)) ? Number(row.shipping_fee_cents) : 1800,
    fullLookDiscountRate: Number(row.full_look_discount_rate ?? fallback.fullLookDiscountRate),
    taxRate: Number(row.tax_rate ?? 0),
    activeThemePreset: row.active_theme_preset || fallback.activeThemePreset,
    ...flags,
    updatedAt: row.updated_at || null,
    source: 'database',
  };
}

function parsePagination(query) {
  const rawPage = Number.parseInt(String(query?.page ?? '1'), 10);
  const rawLimit = Number.parseInt(String(query?.limit ?? '24'), 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(100, rawLimit) : 24;
  return { page, limit, offset: (page - 1) * limit };
}

export async function listProducts(pool, query = {}) {
  const { page, limit, offset } = parsePagination(query);
  const editionInput = query.edition ?? query.gender ?? 'all';
  const edition = normalizeEdition(editionInput);
  if (edition === null) {
    throw new CommerceError(400, 'INVALID_EDITION', 'edition must be one of all, women, men, unisex.');
  }

  const category = typeof query.category === 'string' ? query.category.trim().toLowerCase() : 'all';
  const search = typeof (query.search ?? query.q) === 'string' ? String(query.search ?? query.q).trim() : '';
  const rawSort = typeof query.sort === 'string' ? query.sort.trim().toLowerCase() : 'featured';
  const orderBy = SORT_SQL_MAP[rawSort] || SORT_SQL_MAP.featured;

  if (!pool) {
    const demo = buildDemoSeedPayload();
    const variantsByProduct = new Map();
    for (const v of demo.variants) {
      if (!variantsByProduct.has(v.productId)) variantsByProduct.set(v.productId, []);
      variantsByProduct.get(v.productId).push(v);
    }

    let items = demo.products.slice();
    if (edition !== 'all') {
      items = items.filter((p) => p.edition === edition || p.edition === 'unisex');
    }
    if (category && category !== 'all') {
      items = items.filter((p) => p.category === category || p.filterGroup === category);
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter((p) => {
        const hay = `${p.name} ${p.type} ${p.brand} ${p.sku} ${p.category} ${p.fabric}`.toLowerCase();
        return hay.includes(q);
      });
    }

    if (rawSort === 'price-asc') {
      items.sort((a, b) => a.basePriceCents - b.basePriceCents || a.layerOrder - b.layerOrder);
    } else if (rawSort === 'price-desc') {
      items.sort((a, b) => b.basePriceCents - a.basePriceCents || a.layerOrder - b.layerOrder);
    } else if (rawSort === 'layer') {
      items.sort((a, b) => a.layerOrder - b.layerOrder || a.basePriceCents - b.basePriceCents);
    } else {
      items.sort((a, b) => a.layerOrder - b.layerOrder || b.edition.localeCompare(a.edition));
    }

    const total = items.length;
    const paged = items.slice(offset, offset + limit).map((p) => {
      const pVariants = (variantsByProduct.get(p.id) || []).map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        colorway: v.colorway,
        priceCents: v.priceCents,
        stockQty: v.stockQty,
        reservedQty: v.reservedQty,
        availableQty: Math.max(0, v.stockQty - v.reservedQty),
        available: v.available && v.stockQty - v.reservedQty > 0,
        imageUrl: v.imageUrl,
        altText: v.altText,
      }));
      return {
        ...p,
        totalAvailableQty: pVariants.reduce((sum, v) => sum + v.availableQty, 0),
        variants: pVariants,
      };
    });

    return {
      items: paged,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      source: 'fallback',
    };
  }

  const conditions = [];
  const params = [];

  if (edition !== 'all') {
    params.push(edition);
    conditions.push(`(p.edition = $${params.length} OR p.edition = 'unisex')`);
  }

  if (category && category !== 'all') {
    params.push(category);
    conditions.push(`(LOWER(p.category) = $${params.length} OR LOWER(p.filter_group) = $${params.length})`);
  }

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(p.name ILIKE $${idx} OR p.type ILIKE $${idx} OR p.brand ILIKE $${idx} OR p.sku ILIKE $${idx} OR p.category ILIKE $${idx} OR p.fabric ILIKE $${idx})`
    );
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await pool.query(`SELECT COUNT(*)::int AS total FROM products p ${whereSql}`, params);
  const total = countRes.rows[0]?.total || 0;

  const limitParamIdx = params.length + 1;
  const offsetParamIdx = params.length + 2;
  const productRes = await pool.query(
    `SELECT p.id, p.sku, p.name, p.brand, p.type, p.edition, p.category,
            p.filter_group, p.layer_order, p.size_guide, p.option_label,
            p.base_price_cents, p.image_url, p.hover_image_url, p.alt_text,
            p.fabric, p.fit_note, p.care, p.swatches, p.sizes, p.url
     FROM products p
     ${whereSql}
     ORDER BY ${orderBy}
     LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}`,
    [...params, limit, offset]
  );

  const productIds = productRes.rows.map((r) => r.id);
  const variantsByProduct = new Map();

  if (productIds.length > 0) {
    const varRes = await pool.query(
      `SELECT id, product_id, sku, size, colorway, price_cents,
              stock_qty, reserved_qty, available, image_url, alt_text
       FROM product_variants
       WHERE product_id = ANY($1::text[])
       ORDER BY id ASC`,
      [productIds]
    );

    for (const v of varRes.rows) {
      if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
      const stockQty = Number(v.stock_qty);
      const reservedQty = Number(v.reserved_qty);
      const availableQty = Math.max(0, stockQty - reservedQty);
      variantsByProduct.get(v.product_id).push({
        id: Number(v.id),
        sku: v.sku,
        size: v.size,
        colorway: v.colorway,
        priceCents: Number(v.price_cents),
        stockQty,
        reservedQty,
        availableQty,
        available: Boolean(v.available) && availableQty > 0,
        imageUrl: v.image_url,
        altText: v.alt_text,
      });
    }
  }

  const items = productRes.rows.map((row) => {
    const pVariants = variantsByProduct.get(row.id) || [];
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      brand: row.brand,
      type: row.type,
      edition: row.edition,
      category: row.category,
      filterGroup: row.filter_group,
      layerOrder: Number(row.layer_order),
      sizeGuide: row.size_guide,
      optionLabel: row.option_label,
      basePriceCents: Number(row.base_price_cents),
      imageUrl: row.image_url,
      hoverImageUrl: row.hover_image_url,
      altText: row.alt_text,
      fabric: row.fabric,
      fitNote: row.fit_note,
      care: row.care,
      swatches: Array.isArray(row.swatches) ? row.swatches : [],
      sizes: Array.isArray(row.sizes) ? row.sizes : [],
      url: row.url,
      totalAvailableQty: pVariants.reduce((sum, v) => sum + v.availableQty, 0),
      variants: pVariants,
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    source: 'database',
  };
}

export async function listLooks(pool, query = {}) {
  const editionInput = query.edition ?? query.gender ?? 'all';
  const edition = normalizeEdition(editionInput);
  if (edition === null) {
    throw new CommerceError(400, 'INVALID_EDITION', 'edition must be one of all, women, men, unisex.');
  }

  const rawType = typeof query.type === 'string' ? query.type.trim().toLowerCase() : 'all';
  if (rawType !== 'all' && rawType !== 'runway' && rawType !== 'lookbook') {
    throw new CommerceError(400, 'INVALID_LOOK_TYPE', 'type must be one of all, runway, lookbook.');
  }

  if (!pool) {
    const demo = buildDemoSeedPayload();
    const productsById = new Map(demo.products.map((p) => [p.id, p]));
    let looks = demo.looks.slice();
    if (edition !== 'all') {
      looks = looks.filter((l) => l.edition === edition || l.edition === 'unisex');
    }
    if (rawType !== 'all') {
      looks = looks.filter((l) => l.lookType === rawType);
    }

    return {
      looks: looks.map((look, idx) => ({
        id: idx + 1,
        slug: look.slug,
        name: look.name,
        edition: look.edition,
        lookType: look.lookType,
        eyebrow: look.eyebrow,
        description: look.description,
        imageUrl: look.imageUrl,
        thumbImageUrl: look.thumbImageUrl,
        altText: look.altText,
        sortOrder: look.sortOrder,
        pins: look.pins.map((pin) => {
          const prod = productsById.get(pin.productId);
          return {
            pinNumber: pin.pinNumber,
            productId: pin.productId,
            xPercent: pin.xPercent,
            yPercent: pin.yPercent,
            sortOrder: pin.sortOrder,
            productName: prod?.name || pin.productId,
            basePriceCents: prod?.basePriceCents || 0,
            imageUrl: prod?.imageUrl || '',
          };
        }),
      })),
      source: 'fallback',
    };
  }

  const conditions = [];
  const params = [];
  if (edition !== 'all') {
    params.push(edition);
    conditions.push(`(l.edition = $${params.length} OR l.edition = 'unisex')`);
  }
  if (rawType !== 'all') {
    params.push(rawType);
    conditions.push(`l.look_type = $${params.length}`);
  }
  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const lookRes = await pool.query(
    `SELECT l.id, l.slug, l.name, l.edition, l.look_type, l.eyebrow,
            l.description, l.image_url, l.thumb_image_url, l.alt_text, l.sort_order
     FROM looks l
     ${whereSql}
     ORDER BY l.sort_order ASC, l.id ASC`,
    params
  );

  const lookIds = lookRes.rows.map((r) => r.id);
  const pinsByLook = new Map();

  if (lookIds.length > 0) {
    const pinRes = await pool.query(
      `SELECT lp.look_id, lp.pin_number, lp.product_id, lp.x_percent, lp.y_percent, lp.sort_order,
              p.name AS product_name, p.base_price_cents, p.image_url
       FROM look_pins lp
       JOIN products p ON p.id = lp.product_id
       WHERE lp.look_id = ANY($1::int[])
       ORDER BY lp.sort_order ASC, lp.pin_number ASC`,
      [lookIds]
    );

    for (const pin of pinRes.rows) {
      if (!pinsByLook.has(pin.look_id)) pinsByLook.set(pin.look_id, []);
      pinsByLook.get(pin.look_id).push({
        pinNumber: Number(pin.pin_number),
        productId: pin.product_id,
        xPercent: Number(pin.x_percent),
        yPercent: Number(pin.y_percent),
        sortOrder: Number(pin.sort_order),
        productName: pin.product_name,
        basePriceCents: Number(pin.base_price_cents),
        imageUrl: pin.image_url,
      });
    }
  }

  return {
    looks: lookRes.rows.map((l) => ({
      id: Number(l.id),
      slug: l.slug,
      name: l.name,
      edition: l.edition,
      lookType: l.look_type,
      eyebrow: l.eyebrow,
      description: l.description,
      imageUrl: l.image_url,
      thumbImageUrl: l.thumb_image_url,
      altText: l.alt_text,
      sortOrder: Number(l.sort_order),
      pins: pinsByLook.get(l.id) || [],
    })),
    source: 'database',
  };
}

export function validateOrderInput(payload, { requireCustomer = true } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new CommerceError(400, 'INVALID_BODY', 'Request body must be a JSON object.');
  }

  const rawItems = payload.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new CommerceError(400, 'EMPTY_ITEMS', 'At least one variant item is required to reserve an order.');
  }
  if (rawItems.length > 50) {
    throw new CommerceError(400, 'TOO_MANY_ITEMS', 'A single order reservation cannot exceed 50 line items.');
  }

  const aggregatedByVariant = new Map();
  const normalizedLines = [];

  for (let i = 0; i < rawItems.length; i++) {
    const row = rawItems[i];
    if (!row || typeof row !== 'object') {
      throw new CommerceError(400, 'INVALID_ITEM', `Item at index ${i} must be an object.`);
    }
    const rawVarId =
      typeof row.variantId === 'string' && /^\d+$/.test(row.variantId.trim())
        ? Number(row.variantId.trim())
        : row.variantId;
    const qty = row.quantity;

    if (!Number.isSafeInteger(rawVarId) || rawVarId <= 0) {
      throw new CommerceError(400, 'INVALID_VARIANT_ID', `Item at index ${i} has an invalid variantId.`);
    }
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 20) {
      throw new CommerceError(
        400,
        'INVALID_QUANTITY',
        `Item at index ${i} quantity must be an integer between 1 and 20.`
      );
    }

    const colorway =
      typeof row.colorway === 'string' && row.colorway.trim()
        ? row.colorway.trim().slice(0, 80)
        : null;

    const totalQtyForVariant = (aggregatedByVariant.get(rawVarId) || 0) + qty;
    if (totalQtyForVariant > 20) {
      throw new CommerceError(
        400,
        'QUANTITY_LIMIT_EXCEEDED',
        `Combined quantity for variant ${rawVarId} cannot exceed 20 units per order.`
      );
    }
    aggregatedByVariant.set(rawVarId, totalQtyForVariant);
    normalizedLines.push({ variantId: rawVarId, quantity: qty, colorway });
  }

  const rawCustomer = payload.customer;
  if (requireCustomer && (!rawCustomer || typeof rawCustomer !== 'object' || Array.isArray(rawCustomer))) {
    throw new CommerceError(400, 'INVALID_CUSTOMER', 'Customer shipping information is required.');
  }

  const customerObj = rawCustomer && typeof rawCustomer === 'object' && !Array.isArray(rawCustomer) ? rawCustomer : {};
  const name = typeof customerObj.name === 'string' ? customerObj.name.trim() : '';
  const email = typeof customerObj.email === 'string' ? customerObj.email.trim().toLowerCase() : '';
  const address = typeof customerObj.address === 'string' ? customerObj.address.trim() : '';
  const city = typeof customerObj.city === 'string' ? customerObj.city.trim() : '';
  const postal = typeof customerObj.postal === 'string' ? customerObj.postal.trim() : '';
  const country =
    typeof customerObj.country === 'string' && customerObj.country.trim()
      ? customerObj.country.trim().toUpperCase().slice(0, 16)
      : 'US';
  const notes = typeof payload.notes === 'string' ? payload.notes.trim().slice(0, 500) : '';
  const rawLookSlug = payload.lookSlug ?? payload.lookId ?? payload.bundleLookSlug;
  const bundleLookSlug =
    typeof rawLookSlug === 'string' && rawLookSlug.trim()
      ? rawLookSlug.trim().toLowerCase().slice(0, 120)
      : null;

  if (requireCustomer || name) {
    if (!name || name.length > 120) {
      throw new CommerceError(400, 'INVALID_CUSTOMER_NAME', 'A valid customer name (1-120 characters) is required.');
    }
  }
  if (requireCustomer || email) {
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      throw new CommerceError(400, 'INVALID_CUSTOMER_EMAIL', 'A valid customer email address is required.');
    }
  }
  if (requireCustomer || address) {
    if (!address || address.length > 240) {
      throw new CommerceError(400, 'INVALID_SHIPPING_ADDRESS', 'A valid shipping address is required.');
    }
  }
  if (requireCustomer || city) {
    if (!city || city.length > 100) {
      throw new CommerceError(400, 'INVALID_SHIPPING_CITY', 'A valid shipping city is required.');
    }
  }
  if (requireCustomer || postal) {
    if (!postal || postal.length > 30) {
      throw new CommerceError(400, 'INVALID_SHIPPING_POSTAL', 'A valid postal code is required.');
    }
  }

  const mergedLines = [];
  const lineKeyMap = new Map();
  for (const line of normalizedLines) {
    const key = `${line.variantId}::${line.colorway || ''}`;
    if (lineKeyMap.has(key)) {
      lineKeyMap.get(key).quantity += line.quantity;
    } else {
      const entry = { ...line };
      lineKeyMap.set(key, entry);
      mergedLines.push(entry);
    }
  }

  const sortedVariantIds = Array.from(aggregatedByVariant.keys()).sort((a, b) => a - b);

  return {
    mergedLines,
    aggregatedByVariant,
    sortedVariantIds,
    bundleLookSlug,
    customer: { name, email, address, city, postal, country },
    notes,
  };
}

function validateReservationPayload(payload) {
  return validateOrderInput(payload, { requireCustomer: true });
}

export function computeAuthoritativeBundleDiscountCents({
  lineItems,
  looks,
  discountRate,
  preferredLookSlug = null,
}) {
  if (!looks.length || !(discountRate > 0 && discountRate < 1)) {
    return { discountCents: 0, matchedLooks: [] };
  }

  const productUnits = new Map();
  for (const line of lineItems) {
    if (!productUnits.has(line.productId)) {
      productUnits.set(line.productId, []);
    }
    const list = productUnits.get(line.productId);
    for (let i = 0; i < line.quantity; i++) {
      list.push(line.unitPriceCents);
    }
  }
  for (const list of productUnits.values()) {
    list.sort((a, b) => b - a);
  }

  const lookAverageValue = (look) =>
    look.productIds.reduce((sum, pid) => {
      const list = productUnits.get(pid);
      return sum + (list && list.length > 0 ? list[0] : 0);
    }, 0);

  const normalizedPref =
    typeof preferredLookSlug === 'string' && preferredLookSlug.trim()
      ? preferredLookSlug.trim().toLowerCase()
      : null;

  const runwayLooks = looks
    .filter((l) => l.productIds.length > 0)
    .sort((a, b) => {
      const aPref = normalizedPref && a.slug === normalizedPref ? 1 : 0;
      const bPref = normalizedPref && b.slug === normalizedPref ? 1 : 0;
      if (aPref !== bPref) return bPref - aPref;
      return lookAverageValue(b) - lookAverageValue(a);
    });

  const matchedLooks = [];
  let discountCents = 0;

  for (const look of runwayLooks) {
    let minAvail = Infinity;
    for (const pid of look.productIds) {
      const avail = (productUnits.get(pid) || []).length;
      if (avail < minAvail) minAvail = avail;
    }

    if (minAvail > 0 && Number.isFinite(minAvail)) {
      let lookSavingsCents = 0;
      for (let s = 0; s < minAvail; s++) {
        let singleLookCents = 0;
        for (const pid of look.productIds) {
          const list = productUnits.get(pid);
          singleLookCents += list.shift();
        }
        lookSavingsCents += Math.round(singleLookCents * discountRate);
      }
      discountCents += lookSavingsCents;
      matchedLooks.push({
        slug: look.slug,
        name: look.name,
        edition: look.edition,
        sets: minAvail,
        savingsCents: lookSavingsCents,
      });
    }
  }

  return { discountCents, matchedLooks };
}

export async function reserveOrder(pool, payload, { userId = null } = {}) {
  const validated = validateReservationPayload(payload);

  if (!pool) {
    throw new CommerceError(
      503,
      'DATABASE_NOT_CONFIGURED',
      'Order stock reservation requires a configured PostgreSQL DATABASE_URL.'
    );
  }

  return withTransaction(pool, async (client) => {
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
      throw new CommerceError(
        400,
        'UNKNOWN_VARIANT',
        `Unknown product variant ID(s): ${missingIds.join(', ')}.`,
        { missingVariantIds: missingIds }
      );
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
    let isDemoOrder = false;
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
    });

    const discountedSubtotalCents = Math.max(0, subtotalCents - discountCents);
    const shippingCents = discountedSubtotalCents >= freeShippingThresholdCents ? 0 : shippingFeeCents;
    const taxCents = Math.round(discountedSubtotalCents * taxRate);
    const totalCents = discountedSubtotalCents + shippingCents + taxCents;

    // Reserve stock deterministically in sorted variant ID order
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
        expires_at, user_id
      )
      VALUES (
        $1, 'pending', 'reserved', $2,
        $3, $4, $5, $6, $7,
        $8, $9, $10, $11,
        $12, $13, $14::jsonb, $15, $16,
        NOW() + INTERVAL '15 minutes', $17
      )
      RETURNING id, order_number, payment_status, fulfillment_status, currency,
                subtotal_cents, discount_cents, shipping_cents, tax_cents, total_cents,
                matched_looks, expires_at, created_at`,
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

    return {
      orderId: Number(createdOrder.id),
      orderNumber: createdOrder.order_number,
      paymentStatus: createdOrder.payment_status,
      fulfillmentStatus: createdOrder.fulfillment_status,
      currency: createdOrder.currency,
      subtotalCents: Number(createdOrder.subtotal_cents),
      discountCents: Number(createdOrder.discount_cents),
      shippingCents: Number(createdOrder.shipping_cents),
      taxCents: Number(createdOrder.tax_cents),
      totalCents: Number(createdOrder.total_cents),
      matchedLooks: Array.isArray(createdOrder.matched_looks) ? createdOrder.matched_looks : matchedLooks,
      expiresAt: createdOrder.expires_at,
      createdAt: createdOrder.created_at,
      customer: validated.customer,
      items: orderLines,
    };
  });
}
