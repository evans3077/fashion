import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GRADE,
  LOOK_GRADES,
  resolveLookGrade,
  getLookGradePreset,
} from './look-filters.js';

test('LOOK_GRADES exposes Studio, Warm, Cool, and Noir presets', () => {
  assert.deepEqual(
    LOOK_GRADES.map((g) => g.id),
    ['studio', 'warm', 'cool', 'noir']
  );
  for (const grade of LOOK_GRADES) {
    assert.ok(grade.label.length > 0);
    assert.ok(grade.cssFilter.length > 0);
    assert.ok(grade.stageBg.startsWith('#'));
  }
});

test('resolveLookGrade normalizes valid ids and falls back to studio', () => {
  assert.equal(resolveLookGrade('warm'), 'warm');
  assert.equal(resolveLookGrade(' COOL '), 'cool');
  assert.equal(resolveLookGrade('noir'), 'noir');
  assert.equal(resolveLookGrade('unknown'), DEFAULT_GRADE);
  assert.equal(resolveLookGrade(null), DEFAULT_GRADE);
});

test('getLookGradePreset returns matching filter preset object', () => {
  const warm = getLookGradePreset('warm');
  assert.equal(warm.id, 'warm');
  assert.ok(warm.cssFilter.includes('sepia'));

  const fallback = getLookGradePreset('invalid');
  assert.equal(fallback.id, 'studio');
  assert.equal(fallback.cssFilter, 'none');
});
