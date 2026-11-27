import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIZE_GUIDE_CHARTS,
  resolveSizeGuideCategory,
  getSizeGuideChart,
} from './size-guide.js';

test('resolveSizeGuideCategory maps shoe hints to footwear and others to apparel', () => {
  assert.equal(resolveSizeGuideCategory('footwear'), 'footwear');
  assert.equal(resolveSizeGuideCategory('shoes'), 'footwear');
  assert.equal(resolveSizeGuideCategory('Shoe size'), 'footwear');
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
