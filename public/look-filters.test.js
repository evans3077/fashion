import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GRADE,
  LOOK_GRADES,
  resolveLookGrade,
  getLookGradePreset,
} from './look-filters.js';

test('LOOK_GRADES includes studio, warm, cool, and noir presets with required fields', () => {
  assert.equal(DEFAULT_GRADE, 'studio');
  assert.deepEqual(
    LOOK_GRADES.map((g) => g.id),
    ['studio', 'warm', 'cool', 'noir']
  );
  for (const preset of LOOK_GRADES) {
    assert.ok(preset.label && typeof preset.label === 'string');
    assert.ok(preset.description && typeof preset.description === 'string');
    assert.ok(preset.cssFilter && typeof preset.cssFilter === 'string');
    assert.ok(preset.stageBg && typeof preset.stageBg === 'string');
  }
});

test('resolveLookGrade normalizes valid preset ids and falls back to studio', () => {
  assert.equal(resolveLookGrade('studio'), 'studio');
  assert.equal(resolveLookGrade('WARM'), 'warm');
  assert.equal(resolveLookGrade('  Cool '), 'cool');
  assert.equal(resolveLookGrade('noir'), 'noir');
  assert.equal(resolveLookGrade('sepia'), 'studio');
  assert.equal(resolveLookGrade(null), 'studio');
  assert.equal(resolveLookGrade(undefined), 'studio');
});

test('getLookGradePreset returns matching preset or studio fallback', () => {
  const noir = getLookGradePreset('noir');
  assert.equal(noir.id, 'noir');
  assert.equal(noir.label, 'Noir');
  assert.match(noir.cssFilter, /grayscale\(1\)/);

  const fallback = getLookGradePreset('unknown-preset');
  assert.equal(fallback.id, 'studio');
  assert.equal(fallback.cssFilter, 'none');
});
