import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIZE_GUIDE_CHARTS,
  resolveSizeGuideCategory,
  getSizeGuideChart,
} from './size-guide.js';

test('resolveSizeGuideCategory maps shoe and trouser hints to their categories and others to apparel', () => {
  assert.equal(resolveSizeGuideCategory('footwear'), 'footwear');
  assert.equal(resolveSizeGuideCategory('shoes'), 'footwear');
  assert.equal(resolveSizeGuideCategory('Shoe size'), 'footwear');
  assert.equal(resolveSizeGuideCategory('bottoms'), 'bottoms');
  assert.equal(resolveSizeGuideCategory('Trouser waist'), 'bottoms');
  assert.equal(resolveSizeGuideCategory('denim'), 'bottoms');
  assert.equal(resolveSizeGuideCategory('apparel'), 'apparel');
  assert.equal(resolveSizeGuideCategory('Size'), 'apparel');
  assert.equal(resolveSizeGuideCategory(''), 'apparel');
});

test('footwear chart covers every lookbook EU shoe size 40-46 with 5 conversion columns', () => {
  const chart = getSizeGuideChart('footwear');
  assert.deepEqual(chart.columns, ['EU', 'US Men’s', 'US Women’s', 'UK', 'CM']);
  assert.deepEqual(
    chart.rows.map((r) => r[0]),
    ['40', '41', '42', '43', '44', '45', '46']
  );
  for (const row of chart.rows) {
    assert.equal(row.length, chart.columns.length);
  }
});

test('bottoms chart covers waist sizes 28-36 with 6 conversion columns', () => {
  const chart = getSizeGuideChart('bottoms');
  assert.deepEqual(chart.columns, ['Waist', 'US / Alpha', 'EU / IT', 'Waist (in)', 'Waist (cm)', 'Inseam (cm)']);
  assert.deepEqual(
    chart.rows.map((r) => r[0]),
    ['28', '30', '32', '34', '36']
  );
  for (const row of chart.rows) {
    assert.equal(row.length, chart.columns.length);
  }
});

test('apparel chart covers every lookbook apparel size S-XL with 6 conversion columns', () => {
  const chart = getSizeGuideChart('apparel');
  assert.deepEqual(chart.columns, ['Size', 'US / Alpha', 'EU / IT', 'UK', 'Chest (in)', 'Chest (cm)']);
  assert.deepEqual(
    chart.rows.map((r) => r[0]),
    ['S', 'M', 'L', 'XL']
  );
  for (const row of chart.rows) {
    assert.equal(row.length, chart.columns.length);
  }
});

test('getSizeGuideChart falls back to apparel for unknown category', () => {
  assert.equal(getSizeGuideChart('unknown'), SIZE_GUIDE_CHARTS.apparel);
});

test('resolveSizeGuideCategory maps women hints to dedicated women sizing charts', () => {
  assert.equal(resolveSizeGuideCategory('women-footwear'), 'women-footwear');
  assert.equal(resolveSizeGuideCategory('Women Shoe size'), 'women-footwear');
  assert.equal(resolveSizeGuideCategory('women-bottoms'), 'women-bottoms');
  assert.equal(resolveSizeGuideCategory('Women Skirt Waist'), 'women-bottoms');
  assert.equal(resolveSizeGuideCategory('women-apparel'), 'women-apparel');

  const wFoot = getSizeGuideChart('women-footwear');
  assert.deepEqual(
    wFoot.rows.map((r) => r[0]),
    ['36', '37', '38', '39', '40', '41']
  );

  const wBottom = getSizeGuideChart('women-bottoms');
  assert.deepEqual(
    wBottom.rows.map((r) => r[0]),
    ['24', '26', '28', '30', '32']
  );

  const wApparel = getSizeGuideChart('women-apparel');
  assert.deepEqual(
    wApparel.rows.map((r) => r[0]),
    ['XXS', 'XS', 'S', 'M', 'L']
  );
});
