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
  getProductById,
  getSwatchForItem,
  getLookSlug,
  computeBagTotals,
  computeCartSummary,
  computeFreeShippingProgress,
  computeLookBundlePricing,
  getRecommendedDefaultVariant,
  updateBagEntryVariant,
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

test('product data hygiene: no placeholder vendor strings, third-party brands, or external URLs', () => {
  for (const item of ALL_COLLECTION_ITEMS) {
    assert.ok(!/password/i.test(item.brand), `Invalid brand string on ${item.id}: ${item.brand}`);
    assert.ok(!/nike|jordan|tatum|luka|nikey/i.test(`${item.brand} ${item.name} ${item.type} ${item.url}`), `Third-party brand token on ${item.id}`);
    assert.ok(!/from the original lookbook/i.test(item.type), `Placeholder copy on ${item.id}`);
    assert.ok(item.url.startsWith('/products/'), `Expected internal PDP URL on ${item.id}, got ${item.url}`);
    assert.ok(item.fabric && item.fitNote && item.care, `Missing atelier fabric/fit/care specs on ${item.id}`);
  }
});

test('variant swatch integrity: no cross-silhouette or cross-category image mismatches', () => {
  const tote = getProductById('w-taupe-tote');
  assert.ok(tote.swatches.every((s) => !s.image.includes('marvin') && !s.image.includes('cap')));

  const loafers = getProductById('w-espresso-loafers');
  assert.ok(loafers.swatches.every((s) => s.image.includes('loafers')));

  const boots = getProductById('w-ankle-boots');
  assert.ok(boots.swatches.every((s) => s.image.includes('boots')));

  const skirt = getProductById('w-satin-maxi-skirt');
  assert.ok(skirt.swatches.every((s) => s.image.includes('skirt')));

  const creamTrousers = getProductById('w-cream-trousers');
  assert.ok(creamTrousers.swatches.every((s) => s.image.includes('cream_trousers')));

  const tee = getProductById('tshirt');
  const wTee = getProductById('w-boxy-black-tee');
  assert.ok(tee.swatches.every((s) => !s.image.includes('hoodie')));
  assert.ok(wTee.swatches.every((s) => !s.image.includes('hoodie')));

  const tank = getProductById('w-ivory-ribbed-tank');
  assert.ok(tank.swatches.every((s) => s.image.includes('ribbed_tank')));

  const blazer = getProductById('w-charcoal-blazer');
  assert.ok(blazer.swatches.every((s) => s.image.includes('blazer')));

  const trench = getProductById('w-olive-trench');
  assert.ok(trench.swatches.every((s) => s.image.includes('trench')));

  const cap = getProductById('utility-twill-cap');
  assert.ok(cap.swatches.every((s) => s.image.includes('cap')));

  const marvin = getProductById('ribbed-knit-marvin');
  assert.ok(marvin.swatches.every((s) => s.image.includes('marvin') || s.image.includes('beanie')));
  assert.equal(getSwatchForItem(marvin, 'Charcoal Merino').isColorPreview, undefined);

  assert.equal(getSwatchForItem(tote, 'Stone Pebbled').isColorPreview, true);
  assert.equal(getSwatchForItem(tote, 'Espresso Calf').isColorPreview, undefined);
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

  const customDiscount = computeLookBundlePricing(CATALOG_DATA.womenLooks[0].products, ALL_COLLECTION_ITEMS, 0.15);
  assert.equal(customDiscount.subtotal, 733);
  assert.equal(customDiscount.bundleTotal, 623.05);
});

test('computeCartSummary applies automatic 10% Full Look Edit bundle discount when all pieces of a look are in bag', () => {
  const variantMap = new Map();
  for (const item of ALL_COLLECTION_ITEMS) {
    for (const variant of item.variants) {
      variantMap.set(variant.id, { item, variant });
    }
  }
  const byId = new Map(ALL_COLLECTION_ITEMS.map((i) => [i.id, i]));
  const look1Entries = CATALOG_DATA.womenLooks[0].products.map((id) => ({
    id: byId.get(id).variants[0].id,
    quantity: 1,
  }));

  const summary = computeCartSummary(look1Entries, variantMap);
  assert.equal(summary.count, 4);
  assert.equal(summary.subtotal, 733);
  assert.equal(summary.bundleDiscount, 73.3);
  assert.equal(summary.finalTotal, 659.7);
  assert.equal(summary.matchedLooks.length, 1);
  assert.equal(summary.matchedLooks[0].slug, 'tailored-atelier');
  assert.equal(getLookSlug(CATALOG_DATA.womenLooks[0]), 'tailored-atelier');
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
    wishlistIds: new Set(['w-olive-trench', 'sand-nubuck-runner']),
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
      { id: 57100100100001, quantity: 2 },
      { id: 57100100500001, quantity: 1 },
      { id: 58100100100003, quantity: 1 },
    ],
    variantMap
  );
  assert.deepEqual(totals, { count: 4, subtotal: 580 });
});

test('computeCartSummary handles partial removal, multiple look sets, mixed quantities, and shared items without double-discounting', () => {
  const variantMap = new Map();
  for (const item of ALL_COLLECTION_ITEMS) {
    for (const variant of item.variants) {
      variantMap.set(variant.id, { item, variant });
    }
  }
  const byId = new Map(ALL_COLLECTION_ITEMS.map((i) => [i.id, i]));

  // 1. Partial removal drops discount cleanly
  const partialLook1 = CATALOG_DATA.womenLooks[0].products.slice(0, 3).map((id) => ({
    id: byId.get(id).variants[0].id,
    quantity: 1,
  }));
  const partialSummary = computeCartSummary(partialLook1, variantMap);
  assert.equal(partialSummary.bundleDiscount, 0);
  assert.equal(partialSummary.finalTotal, partialSummary.subtotal);
  assert.equal(partialSummary.matchedLooks.length, 0);

  // 2. Mixed quantities across pieces of a look discount only complete sets (min qty = 1)
  const mixedLook2 = CATALOG_DATA.womenLooks[1].products.map((id, idx) => ({
    id: byId.get(id).variants[0].id,
    quantity: idx === 0 ? 2 : 1,
  }));
  const mixedSummary = computeCartSummary(mixedLook2, variantMap);
  assert.equal(mixedSummary.matchedLooks.length, 1);
  assert.equal(mixedSummary.matchedLooks[0].sets, 1);

  // 3. Double quantity on every piece in a look yields 2x look savings
  const doubleLook2 = CATALOG_DATA.womenLooks[1].products.map((id) => ({
    id: byId.get(id).variants[0].id,
    quantity: 2,
  }));
  const doubleSummary = computeCartSummary(doubleLook2, variantMap);
  assert.equal(doubleSummary.matchedLooks.length, 1);
  assert.equal(doubleSummary.matchedLooks[0].sets, 2);
  assert.equal(doubleSummary.bundleDiscount, Math.round(mixedSummary.bundleDiscount * 2 * 100) / 100);

  // 4. Shared item across two looks is never double-discounted
  const combinedUniqueIds = Array.from(
    new Set([...CATALOG_DATA.womenLooks[0].products, ...CATALOG_DATA.womenLooks[2].products])
  );
  const singleSharedEntries = combinedUniqueIds.map((id) => ({
    id: byId.get(id).variants[0].id,
    quantity: 1,
  }));
  const sharedSummary = computeCartSummary(singleSharedEntries, variantMap);
  assert.ok(sharedSummary.bundleDiscount < sharedSummary.subtotal * 0.11);
});

test('getRecommendedDefaultVariant selects smart midpoint size rather than edge size', () => {
  const loafers = getProductById('w-espresso-loafers');
  const mid = getRecommendedDefaultVariant(loafers);
  assert.equal(mid.o[0], '39');
  assert.notEqual(mid.o[0], '36');

  const tee = getProductById('tshirt');
  const teeMid = getRecommendedDefaultVariant(tee);
  assert.equal(teeMid.o[0], 'L');
});

test('updateBagEntryVariant swaps size in place, merges duplicate target variants, and rejects cross-item swaps', () => {
  const variantMap = new Map();
  for (const item of ALL_COLLECTION_ITEMS) {
    for (const variant of item.variants) {
      variantMap.set(variant.id, { item, variant });
    }
  }
  const loafers = getProductById('w-espresso-loafers');
  const boots = getProductById('w-ankle-boots');
  const v36 = loafers.variants[0].id;
  const v39 = loafers.variants[3].id;
  const v40 = loafers.variants[4].id;

  // Swap size 36 -> 39 cleanly
  const initial = [{ id: v36, quantity: 1, color: 'Espresso Calf' }];
  const swapped = updateBagEntryVariant(initial, 0, v39, variantMap);
  assert.equal(swapped.length, 1);
  assert.equal(swapped[0].id, v39);
  assert.equal(swapped[0].color, 'Espresso Calf');

  // Swapping to a size already present merges quantities (capped at 20)
  const duplicateCase = [
    { id: v36, quantity: 2, color: 'Espresso Calf' },
    { id: v40, quantity: 3, color: 'Espresso Calf' },
  ];
  const merged = updateBagEntryVariant(duplicateCase, 0, v40, variantMap);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, v40);
  assert.equal(merged[0].quantity, 5);

  // Reject swapping to a variant belonging to a different product
  const rejected = updateBagEntryVariant(initial, 0, boots.variants[0].id, variantMap);
  assert.equal(rejected[0].id, v36);
});
