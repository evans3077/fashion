import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_DATA,
  LOOK_PIN_SPECS,
  ORDER_RANKS,
  filterProductsByCategory,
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

test('bundle pricing computes exact 10% savings per look', () => {
  const fourPiece = computeLookBundlePricing(CATALOG_DATA.looks[0].products);
  assert.equal(fourPiece.subtotal, 712);
  assert.equal(fourPiece.bundleTotal, 640.8);

  const threePiece = computeLookBundlePricing(CATALOG_DATA.looks[1].products);
  assert.equal(threePiece.subtotal, 513);
  assert.equal(threePiece.bundleTotal, 461.7);
});

test('filterProductsByCategory supports all, footwear, bottoms, tops, and headwear', () => {
  const all = filterProductsByCategory(CATALOG_DATA.items, 'all');
  assert.equal(all.length, CATALOG_DATA.items.length);

  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'footwear').length, 3);
  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'bottoms').length, 3);
  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'tops').length, 5);
  assert.equal(filterProductsByCategory(CATALOG_DATA.items, 'headwear').length, 2);
});
