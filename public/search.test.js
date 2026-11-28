import test from 'node:test';
import assert from 'node:assert/strict';
import { searchAtelierCatalog, getRelatedLooksForProduct, getComplementaryProducts } from './search.js';

test('searchAtelierCatalog matches titles, fabrics, SKUs, and looks accurately', () => {
  const trenchRes = searchAtelierCatalog('gabardine');
  assert.ok(trenchRes.items.some((it) => it.id === 'w-olive-trench'));
  assert.ok(trenchRes.total >= 1);

  const skuRes = searchAtelierCatalog('ATL-WFW-011');
  assert.equal(skuRes.items.length, 1);
  assert.equal(skuRes.items[0].id, 'w-espresso-loafers');

  const lookRes = searchAtelierCatalog('Tailored Atelier');
  assert.ok(lookRes.looks.some((entry) => entry.slug === 'tailored-atelier'));

  const emptyRes = searchAtelierCatalog('   ');
  assert.equal(emptyRes.total, 0);
});

test('getRelatedLooksForProduct and getComplementaryProducts resolve look pairings', () => {
  const looks = getRelatedLooksForProduct('w-olive-trench');
  assert.equal(looks.length, 1);
  assert.equal(looks[0].slug, 'studio-trench');
  assert.equal(looks[0].genderLookIndex, 3);

  const comp = getComplementaryProducts('w-olive-trench');
  assert.ok(comp.some((it) => it.id === 'w-court-sneakers'));
  assert.ok(comp.some((it) => it.id === 'w-cream-trousers'));
  assert.ok(comp.every((it) => it.id !== 'w-olive-trench'));
});
