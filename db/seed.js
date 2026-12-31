import path from 'path';
import { fileURLToPath } from 'url';
import {
  ALL_COLLECTION_ITEMS,
  CATALOG_DATA,
  FREE_SHIPPING_THRESHOLD,
  FULL_LOOK_DISCOUNT_RATE,
  LOOKBOOK_EDITS,
  LOOK_PIN_SPECS,
  WOMEN_LOOK_PIN_SPECS,
  getLookSlug,
} from '../public/catalog.js';
import { DEFAULT_THEME_PRESET_ID, getThemePreset } from '../public/theme-presets.js';
import { runMigrations } from './migrate.js';
import { closePool, getPool, hasDatabaseUrl, withTransaction } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const DEFAULT_VARIANT_STOCK_QTY = 25;

function sanitizeSkuSegment(value) {
  const cleaned = String(value || 'OS')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'OS';
}

export function buildDemoSeedPayload() {
  const preset = getThemePreset(DEFAULT_THEME_PRESET_ID);

  const storeSettings = {
    id: 1,
    brandName: preset.brandName || 'Maison Atelier',
    announcementBar: Array.isArray(preset.announcements) ? preset.announcements.slice() : [],
    currency: 'USD',
    freeShippingThresholdCents: Math.round(Number(FREE_SHIPPING_THRESHOLD || 250) * 100),
    shippingFeeCents: 1800,
    fullLookDiscountRate: Number(FULL_LOOK_DISCOUNT_RATE || 0.1),
    taxRate: 0,
    activeThemePreset: preset.id || DEFAULT_THEME_PRESET_ID,
  };

  const products = [];
  const variants = [];
  const seenVariantSkus = new Set();

  for (const item of ALL_COLLECTION_ITEMS) {
    const basePriceCents = Math.round(Number(item.price || 0) * 100);
    const primaryColorway =
      Array.isArray(item.swatches) && item.swatches[0] && item.swatches[0].name
        ? item.swatches[0].name
        : 'Default';
    const altText = `${item.name}${item.type ? ` — ${item.type}` : ''}`;

    products.push({
      id: item.id,
      sku: item.sku,
      name: item.name,
      brand: item.brand || 'Atelier',
      type: item.type || '',
      edition: item.gender || 'unisex',
      category: item.category,
      filterGroup: item.filterGroup || item.category,
      layerOrder: Number(item.orderRank || 1),
      sizeGuide: item.sizeGuide || 'apparel',
      optionLabel: item.optionLabel || 'Size',
      basePriceCents,
      imageUrl: item.image,
      hoverImageUrl: item.hoverImage || '',
      altText,
      fabric: item.fabric || '',
      fitNote: item.fitNote || '',
      care: item.care || '',
      swatches: Array.isArray(item.swatches) ? item.swatches : [],
      sizes: Array.isArray(item.sizes) ? item.sizes : [],
      url: item.url || `/products/${item.id}`,
      isDemo: true,
    });

    const itemVariants = Array.isArray(item.variants) ? item.variants : [];
    for (const variant of itemVariants) {
      const sizeLabel = Array.isArray(variant.o) && variant.o[0] ? String(variant.o[0]) : 'One Size';
      let variantSku = `${item.sku}-${sanitizeSkuSegment(sizeLabel)}`;
      if (seenVariantSkus.has(variantSku)) {
        variantSku = `${variantSku}-${variant.id}`;
      }
      seenVariantSkus.add(variantSku);

      const available = Boolean(variant.a);
      variants.push({
        id: Number(variant.id),
        productId: item.id,
        sku: variantSku,
        size: sizeLabel,
        colorway: primaryColorway,
        priceCents: basePriceCents,
        stockQty: available ? DEFAULT_VARIANT_STOCK_QTY : 0,
        reservedQty: 0,
        available,
        imageUrl: item.image,
        altText: `${item.name} (${primaryColorway}, ${sizeLabel})`,
        layerOrder: Number(item.orderRank || 1),
        edition: item.gender || 'unisex',
        isDemo: true,
      });
    }
  }

  const looks = [];
  let sortCounter = 1;

  const appendRunwayLooks = (lookList, pinSpecs) => {
    lookList.forEach((look, index) => {
      const slug = getLookSlug(look);
      const specs = Array.isArray(pinSpecs[index]) ? pinSpecs[index] : [];
      const fallbackPins =
        specs.length > 0
          ? specs
          : (look.products || []).map((prodId, idx) => ({
              num: idx + 1,
              id: prodId,
              x: 50,
              y: Math.min(92, Math.max(20, 88 - idx * 20)),
            }));

      looks.push({
        slug,
        name: look.name,
        edition: look.gender || 'women',
        lookType: 'runway',
        eyebrow: look.gender === 'men' ? 'Men’s Runway Look' : 'Women’s Runway Look',
        description: look.description || '',
        imageUrl: look.image,
        thumbImageUrl: look.thumbImage || look.image,
        altText: `${look.name} editorial runway look`,
        sortOrder: sortCounter++,
        isDemo: true,
        pins: fallbackPins.map((pin, pIdx) => ({
          pinNumber: Number(pin.num || pIdx + 1),
          productId: pin.id,
          xPercent: Number(pin.x),
          yPercent: Number(pin.y),
          sortOrder: pIdx + 1,
        })),
      });
    });
  };

  appendRunwayLooks(CATALOG_DATA.womenLooks, WOMEN_LOOK_PIN_SPECS);
  appendRunwayLooks(CATALOG_DATA.looks, LOOK_PIN_SPECS);

  for (const edit of LOOKBOOK_EDITS) {
    looks.push({
      slug: `lookbook-${edit.id}`,
      name: edit.title,
      edition: edit.gender || 'women',
      lookType: 'lookbook',
      eyebrow: edit.eyebrow || '',
      description: edit.caption || '',
      imageUrl: edit.image,
      thumbImageUrl: edit.image,
      altText: edit.alt || edit.title,
      sortOrder: sortCounter++,
      isDemo: true,
      pins: (edit.hotspots || []).map((spot, sIdx) => ({
        pinNumber: Number(spot.num || sIdx + 1),
        productId: spot.id,
        xPercent: Number(spot.x),
        yPercent: Number(spot.y),
        sortOrder: sIdx + 1,
      })),
    });
  }

  return {
    storeSettings,
    products,
    variants,
    looks,
  };
}

export async function resetDemoData(pool) {
  await runMigrations(pool);
  return withTransaction(pool, async (client) => {
    const blockedOrders = await client.query(
      `SELECT COUNT(*)::int AS cnt
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product_variants pv ON pv.id = oi.variant_id
       WHERE pv.is_demo = TRUE AND o.is_demo = FALSE`
    );

    const protectedCount = blockedOrders.rows[0]?.cnt || 0;
    if (protectedCount > 0) {
      throw new Error(
        `Cannot purge demo products while ${protectedCount} non-demo order item(s) reference demo variants.`
      );
    }

    const deletedOrders = await client.query('DELETE FROM orders WHERE is_demo = TRUE RETURNING id');
    const deletedPins = await client.query(
      'DELETE FROM look_pins WHERE look_id IN (SELECT id FROM looks WHERE is_demo = TRUE) RETURNING id'
    );
    const deletedLooks = await client.query('DELETE FROM looks WHERE is_demo = TRUE RETURNING id');
    const deletedVariants = await client.query('DELETE FROM product_variants WHERE is_demo = TRUE RETURNING id');
    const deletedProducts = await client.query('DELETE FROM products WHERE is_demo = TRUE RETURNING id');

    return {
      purged: true,
      deletedOrders: deletedOrders.rowCount || 0,
      deletedPins: deletedPins.rowCount || 0,
      deletedLooks: deletedLooks.rowCount || 0,
      deletedVariants: deletedVariants.rowCount || 0,
      deletedProducts: deletedProducts.rowCount || 0,
    };
  });
}

export async function seedDatabase(pool, { resetDemo = false } = {}) {
  await runMigrations(pool);

  if (resetDemo) {
    return resetDemoData(pool);
  }

  const payload = buildDemoSeedPayload();

  return withTransaction(pool, async (client) => {
    const s = payload.storeSettings;
    await client.query(
      `INSERT INTO store_settings (
        id,
        brand_name,
        announcement_bar,
        currency,
        free_shipping_threshold,
        shipping_fee_cents,
        full_look_discount_rate,
        tax_rate,
        active_theme_preset
      )
      VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (id) DO NOTHING`,
      [
        s.id,
        s.brandName,
        JSON.stringify(s.announcementBar),
        s.currency,
        s.freeShippingThresholdCents,
        s.shippingFeeCents,
        s.fullLookDiscountRate,
        s.taxRate,
        s.activeThemePreset,
      ]
    );

    for (const p of payload.products) {
      await client.query(
        `INSERT INTO products (
          id, sku, name, brand, type, edition, category, filter_group,
          layer_order, size_guide, option_label, base_price_cents,
          image_url, hover_image_url, alt_text, fabric, fit_note, care,
          swatches, sizes, url, is_demo
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10, $11, $12,
          $13, $14, $15, $16, $17, $18,
          $19::jsonb, $20::jsonb, $21, $22
        )
        ON CONFLICT (id) DO UPDATE SET
          sku = EXCLUDED.sku,
          name = EXCLUDED.name,
          brand = EXCLUDED.brand,
          type = EXCLUDED.type,
          edition = EXCLUDED.edition,
          category = EXCLUDED.category,
          filter_group = EXCLUDED.filter_group,
          layer_order = EXCLUDED.layer_order,
          size_guide = EXCLUDED.size_guide,
          option_label = EXCLUDED.option_label,
          base_price_cents = EXCLUDED.base_price_cents,
          image_url = EXCLUDED.image_url,
          hover_image_url = EXCLUDED.hover_image_url,
          alt_text = EXCLUDED.alt_text,
          fabric = EXCLUDED.fabric,
          fit_note = EXCLUDED.fit_note,
          care = EXCLUDED.care,
          swatches = EXCLUDED.swatches,
          sizes = EXCLUDED.sizes,
          url = EXCLUDED.url,
          updated_at = NOW()`,
        [
          p.id,
          p.sku,
          p.name,
          p.brand,
          p.type,
          p.edition,
          p.category,
          p.filterGroup,
          p.layerOrder,
          p.sizeGuide,
          p.optionLabel,
          p.basePriceCents,
          p.imageUrl,
          p.hoverImageUrl,
          p.altText,
          p.fabric,
          p.fitNote,
          p.care,
          JSON.stringify(p.swatches),
          JSON.stringify(p.sizes),
          p.url,
          p.isDemo,
        ]
      );
    }

    for (const v of payload.variants) {
      await client.query(
        `INSERT INTO product_variants (
          id, product_id, sku, size, colorway, price_cents,
          stock_qty, reserved_qty, available, image_url, alt_text,
          layer_order, edition, is_demo
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        ON CONFLICT (id) DO UPDATE SET
          product_id = EXCLUDED.product_id,
          sku = EXCLUDED.sku,
          size = EXCLUDED.size,
          colorway = EXCLUDED.colorway,
          price_cents = EXCLUDED.price_cents,
          available = EXCLUDED.available,
          image_url = EXCLUDED.image_url,
          alt_text = EXCLUDED.alt_text,
          layer_order = EXCLUDED.layer_order,
          edition = EXCLUDED.edition,
          updated_at = NOW()`,
        [
          v.id,
          v.productId,
          v.sku,
          v.size,
          v.colorway,
          v.priceCents,
          v.stockQty,
          v.reservedQty,
          v.available,
          v.imageUrl,
          v.altText,
          v.layerOrder,
          v.edition,
          v.isDemo,
        ]
      );
    }

    let pinCount = 0;
    for (const look of payload.looks) {
      const lookRes = await client.query(
        `INSERT INTO looks (
          slug, name, edition, look_type, eyebrow, description,
          image_url, thumb_image_url, alt_text, sort_order, is_demo
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (slug) DO UPDATE SET
          name = EXCLUDED.name,
          edition = EXCLUDED.edition,
          look_type = EXCLUDED.look_type,
          eyebrow = EXCLUDED.eyebrow,
          description = EXCLUDED.description,
          image_url = EXCLUDED.image_url,
          thumb_image_url = EXCLUDED.thumb_image_url,
          alt_text = EXCLUDED.alt_text,
          sort_order = EXCLUDED.sort_order,
          updated_at = NOW()
        RETURNING id`,
        [
          look.slug,
          look.name,
          look.edition,
          look.lookType,
          look.eyebrow,
          look.description,
          look.imageUrl,
          look.thumbImageUrl,
          look.altText,
          look.sortOrder,
          look.isDemo,
        ]
      );

      const lookId = lookRes.rows[0].id;
      const pinNums = [];

      for (const pin of look.pins) {
        pinNums.push(pin.pinNumber);
        pinCount += 1;
        await client.query(
          `INSERT INTO look_pins (
            look_id, product_id, pin_number, x_percent, y_percent, sort_order
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (look_id, pin_number) DO UPDATE SET
            product_id = EXCLUDED.product_id,
            x_percent = EXCLUDED.x_percent,
            y_percent = EXCLUDED.y_percent,
            sort_order = EXCLUDED.sort_order`,
          [lookId, pin.productId, pin.pinNumber, pin.xPercent, pin.yPercent, pin.sortOrder]
        );
      }

      if (pinNums.length > 0) {
        await client.query('DELETE FROM look_pins WHERE look_id = $1 AND NOT (pin_number = ANY($2::int[]))', [
          lookId,
          pinNums,
        ]);
      } else {
        await client.query('DELETE FROM look_pins WHERE look_id = $1', [lookId]);
      }
    }

    return {
      purged: false,
      productsSeeded: payload.products.length,
      variantsSeeded: payload.variants.length,
      looksSeeded: payload.looks.length,
      pinsSeeded: pinCount,
    };
  });
}

const isDirectCli = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectCli) {
  if (!hasDatabaseUrl()) {
    console.error('Missing DATABASE_URL environment variable. Configure .env before seeding.');
    process.exit(1);
  }
  const resetDemo = process.argv.includes('--reset-demo');
  const pool = getPool();
  seedDatabase(pool, { resetDemo })
    .then((summary) => {
      if (summary.purged) {
        console.log(
          `Demo data purged: ${summary.deletedProducts} products, ${summary.deletedVariants} variants, ${summary.deletedLooks} looks, ${summary.deletedPins} pins, ${summary.deletedOrders} demo orders.`
        );
      } else {
        console.log(
          `Seed complete: ${summary.productsSeeded} products, ${summary.variantsSeeded} variants, ${summary.looksSeeded} looks, ${summary.pinsSeeded} pins.`
        );
      }
    })
    .catch((err) => {
      console.error('Seed operation failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
