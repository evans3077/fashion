import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_DATA,
  ALL_COLLECTION_ITEMS,
  FREE_SHIPPING_THRESHOLD,
  LOOK_PIN_SPECS,
  WOMEN_LOOK_PIN_SPECS,
  LOOKBOOK_EDITS,
  ORDER_RANKS,
  filterProductsByCategory,
  queryCollectionItems,
  getLooksByGender,
  getPinSpecsByGender,
  computeBagTotals,
  computeFreeShippingProgress,
  computeLookBundlePricing,
  validateLookOrdering,
} from './catalog.js';

test('all six runway looks follow strict anatomical order: 1 Shoes -> 2 Trousers -> 3 Tshirt -> 4 Sweatshirt/Hoodie', () => {
  const result = validateLookOrdering();
  assert.deepEqual(result, { ok: true });

  const byId = new Map(CATALOG_DATA.items.map((it) => [it.id, it]));
  for (const look of CATALOG_DATA.looks) {
    const ranks = look.products.map((id) => byId.get(id).orderRank);
    assert.equal(ranks[0], ORDER_RANKS.footwear);
    assert.equal(ranks[1], ORDER_RANKS.bottoms);
    assert.equal(ranks[2], ORDER_RANKS.tee);
    if (ranks.length === 4) {
      assert.equal(ranks[3], ORDER_RANKS.knit);
    }
  }
});

test('all six Women runway looks follow strict bottom-to-top anatomical order', () => {
  const result = validateLookOrdering(CATALOG_DATA.womenLooks, CATALOG_DATA.womenItems);
  assert.deepEqual(result, { ok: true });
  assert.equal(CATALOG_DATA.womenLooks.length, 6);
  assert.equal(getLooksByGender('women'), CATALOG_DATA.womenLooks);
  assert.equal(getLooksByGender('men'), CATALOG_DATA.looks);
  assert.equal(getPinSpecsByGender('women'), WOMEN_LOOK_PIN_SPECS);
  assert.equal(getPinSpecsByGender('men'), LOOK_PIN_SPECS);
});

test('all lookbook pins align bottom-to-top with footwear at feet (>=90%) and trousers mid-leg (60-75%)', () => {
  assert.equal(LOOK_PIN_SPECS.length, CATALOG_DATA.looks.length);
  LOOK_PIN_SPECS.forEach((pins, idx) => {
    const look = CATALOG_DATA.looks[idx];
    assert.equal(pins.length, look.products.length);
    pins.forEach((pin, pi) => {
      assert.equal(pin.num, pi + 1);
      assert.equal(pin.id, look.products[pi]);
    });
    assert.ok(pins[0].y >= 90, `Look ${idx + 1} shoe pin should sit at feet (>=90%), got ${pins[0].y}`);
    assert.ok(pins[1].y >= 60 && pins[1].y <= 75, `Look ${idx + 1} trousers pin should sit mid-leg, got ${pins[1].y}`);
    for (let pi = 1; pi < pins.length; pi++) {
      assert.ok(
        pins[pi].y < pins[pi - 1].y,
        `Look ${idx + 1} pin #${pi + 1} (y=${pins[pi].y}) should be strictly above pin #${pi} (y=${pins[pi - 1].y})`
      );
    }
  });
});

test('all Women runway pins match product order and strictly ascend bottom-to-top', () => {
  assert.equal(WOMEN_LOOK_PIN_SPECS.length, CATALOG_DATA.womenLooks.length);
  WOMEN_LOOK_PIN_SPECS.forEach((pins, idx) => {
    const look = CATALOG_DATA.womenLooks[idx];
    assert.equal(pins.length, look.products.length);
    pins.forEach((pin, pi) => {
      assert.equal(pin.num, pi + 1);
      assert.equal(pin.id, look.products[pi]);
    });
    assert.ok(pins[0].y >= 85, `Women Look ${idx + 1} shoe pin should sit at feet (>=85%), got ${pins[0].y}`);
    for (let pi = 1; pi < pins.length; pi++) {
      assert.ok(
        pins[pi].y < pins[pi - 1].y,
        `Women Look ${idx + 1} pin #${pi + 1} (y=${pins[pi].y}) should be above pin #${pi} (y=${pins[pi - 1].y})`
      );
    }
  });
});

test('bundle pricing computes exact 10% savings per look for Men and Women', () => {
  const fourPiece = computeLookBundlePricing(CATALOG_DATA.looks[0].products);
  assert.equal(fourPiece.subtotal, 712);
  assert.equal(fourPiece.bundleTotal, 640.8);

  const threePiece = computeLookBundlePricing(CATALOG_DATA.looks[1].products);
  assert.equal(threePiece.subtotal, 513);
  assert.equal(threePiece.bundleTotal, 461.7);

  const womenLook1 = computeLookBundlePricing(CATALOG_DATA.womenLooks[0].products);
  assert.equal(womenLook1.subtotal, 733);
  assert.equal(womenLook1.bundleTotal, 659.7);
});

test('filterProductsByCategory supports all, footwear, bottoms, tops, and headwear', () => {
  const all = filterProductsByCategory(CATALOG_DATA.items, 'all');
  assert.equal(all.length, CATALOG_DATA.items.length);

  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'footwear').length, 3);
  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'bottoms').length, 3);
  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'tops').length, 5);
  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'headwear').length, 2);

  assert.equal(CATALOG_DATA.womenItems.length, 14);
  assert.equal(ALL_COLLECTION_ITEMS.length, 27);
});

test('queryCollectionItems filters by search query, gender, wishlistIds, and sorts accurately', () => {
  const denimMatches = queryCollectionItems(CATALOG_DATA.items, {
    filterGroup: 'bottoms',
    searchQuery: 'selvedge',
  });
  assert.equal(denimMatches.length, 1);
  assert.equal(denimMatches[0].id, 'relaxed-wash-denim');

  const asc = queryCollectionItems(CATALOG_DATA.items, { sortBy: 'price-asc' });
  assert.equal(asc[0].price, 55);
  assert.equal(asc[asc.length - 1].price, 199);

  const desc = queryCollectionItems(CATALOG_DATA.items, { sortBy: 'price-desc' });
  assert.equal(desc[0].price, 199);
  assert.equal(desc[desc.length - 1].price, 55);

  const womenOnly = queryCollectionItems(ALL_COLLECTION_ITEMS, { gender: 'women' });
  assert.equal(womenOnly.length, 14);
  assert.ok(womenOnly.every((item) => item.gender === 'women'));

  const savedOnly = queryCollectionItems(ALL_COLLECTION_ITEMS, {
    savedOnly: true,
    wishlistIds: new Set(['w-olive-trench', 'tatum-5-orbit']),
  });
  assert.equal(savedOnly.length, 2);
});

test('editorial lookbook hotspots resolve to valid products and every SKU defines swatches', () => {
  const byId = new Map(ALL_COLLECTION_ITEMS.map((item) => [item.id, item]));
  assert.equal(LOOKBOOK_EDITS.length, 2);
  for (const edit of LOOKBOOK_EDITS) {
    assert.ok(edit.hotspots.length >= 3);
    for (const spot of edit.hotspots) {
      assert.ok(byId.has(spot.id), `Lookbook hotspot missing SKU: ${spot.id}`);
    }
  }
  for (const item of ALL_COLLECTION_ITEMS) {
    assert.ok(Array.isArray(item.swatches) && item.swatches.length >= 2, `Missing swatches on ${item.id}`);
  }
});

test('computeFreeShippingProgress calculates threshold progress cleanly', () => {
  assert.equal(FREE_SHIPPING_THRESHOLD, 250);
  const partial = computeFreeShippingProgress(100);
  assert.deepEqual(partial, {
    threshold: 250,
    subtotal: 100,
    remaining: 150,
    pct: 40,
    unlocked: false,
  });

  const unlocked = computeFreeShippingProgress(310);
  assert.deepEqual(unlocked, {
    threshold: 250,
    subtotal: 310,
    remaining: 0,
    pct: 100,
    unlocked: true,
  });
});

test('computeBagTotals sums quantities and line-item prices accurately across Men and Women SKUs', () => {
  const variantMap = new Map();
  for (const item of ALL_COLLECTION_ITEMS) {
    for (const variant of item.variants) {
      variantMap.set(variant.id, { item, variant });
    }
  }
  const totals = computeBagTotals(
    [
      { id: 57100100100001, quantity: 2 }, // Relaxed Wash Denim ($165 * 2 = $330)
      { id: 57100100500001, quantity: 1 }, // Ribbed Knit Marvin ($65)
      { id: 58100100100003, quantity: 1 }, // Women Espresso Leather Loafers ($185)
    ],
    variantMap
  );
  assert.deepEqual(totals, { count: 4, subtotal: 580 });
});

