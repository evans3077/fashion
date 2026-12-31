import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, buildPath, normalizeLookParam, formatLookParam } from './router.js';

test('normalizeLookParam and formatLookParam handle 1-based look numbers cleanly', () => {
  assert.equal(normalizeLookParam('01'), 0);
  assert.equal(normalizeLookParam('03'), 2);
  assert.equal(normalizeLookParam('6'), 5);
  assert.equal(normalizeLookParam('9'), null);
  assert.equal(formatLookParam(0), '01');
  assert.equal(formatLookParam(2), '03');
});

test('parseRoute parses home deep links, collections, PDPs, looks, search, and pages', () => {
  const home = parseRoute('/', '?gender=men&look=03&grade=warm');
  assert.equal(home.view, 'home');
  assert.equal(home.gender, 'men');
  assert.equal(home.lookIdx, 2);
  assert.equal(home.grade, 'warm');

  const pdp = parseRoute('/products/w-olive-trench', '?color=Charcoal%20Gabardine');
  assert.equal(pdp.view, 'product');
  assert.equal(pdp.productId, 'w-olive-trench');
  assert.equal(pdp.color, 'Charcoal Gabardine');

  const col = parseRoute('/collections/women', '?filter=footwear&sort=price-asc');
  assert.equal(col.view, 'collection');
  assert.equal(col.gender, 'women');
  assert.equal(col.filter, 'footwear');
  assert.equal(col.sort, 'price-asc');

  const look = parseRoute('/looks/gallery-atelier', '?grade=noir');
  assert.equal(look.view, 'look');
  assert.equal(look.slug, 'gallery-atelier');
  assert.equal(look.grade, 'noir');

  const srch = parseRoute('/search', '?q=merino&gender=women');
  assert.equal(srch.view, 'search');
  assert.equal(srch.q, 'merino');
  assert.equal(srch.gender, 'women');

  const page = parseRoute('/pages/shipping', '');
  assert.equal(page.view, 'page');
  assert.equal(page.pageId, 'shipping');

  const account = parseRoute('/account', '?tab=admin');
  assert.equal(account.view, 'account');
  assert.equal(account.tab, 'admin');
});

test('buildPath round-trips home, collection, product, search, and account URLs accurately', () => {
  assert.equal(buildPath({ view: 'home', gender: 'men', lookIdx: 2 }), '/?gender=men&look=03');
  assert.equal(buildPath({ view: 'product', productId: 'w-olive-trench' }), '/products/w-olive-trench');
  assert.equal(
    buildPath({ view: 'collection', gender: 'women', filter: 'bottoms', sort: 'layer' }),
    '/collections/women?filter=bottoms&sort=layer'
  );
  assert.equal(buildPath({ view: 'search', q: 'gabardine', gender: 'all' }), '/search?q=gabardine');
  assert.equal(buildPath({ view: 'page', pageId: 'contact' }), '/pages/contact');
  assert.equal(buildPath({ view: 'account', tab: 'orders' }), '/account');
  assert.equal(buildPath({ view: 'account', tab: 'admin' }), '/account?tab=admin');
});
