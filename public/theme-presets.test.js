import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME_PRESET_ID,
  THEME_PRESETS,
  resolveThemePreset,
  getThemePreset,
  getPresetCssVariables,
  getAnnouncementMessages,
  formatDiscountPercent,
} from './theme-presets.js';

const REQUIRED_TOKENS = [
  '--sf-paper',
  '--sf-card',
  '--sf-surface',
  '--sf-ink',
  '--sf-muted',
  '--sf-line',
  '--sf-accent',
  '--sf-on-accent',
  '--rw-c-stage',
  '--rw-c-panel',
  '--rw-c-text',
  '--rw-c-muted',
  '--rw-c-accent',
  '--rw-c-on-accent',
  '--rw-c-line',
  '--rw-card',
  '--rw-hf',
];

test('resolveThemePreset normalizes known IDs and falls back safely', () => {
  assert.equal(DEFAULT_THEME_PRESET_ID, 'quiet-luxury');
  assert.equal(resolveThemePreset('soft-minimal'), 'soft-minimal');
  assert.equal(resolveThemePreset('  NOIR-ARCHITECTURAL '), 'noir-architectural');
  assert.equal(resolveThemePreset('unknown-theme'), 'quiet-luxury');
  assert.equal(resolveThemePreset(null), 'quiet-luxury');
});

test('all curated theme presets expose complete tokens, announcements, and valid bundle discount rates', () => {
  assert.ok(THEME_PRESETS.length >= 3);
  for (const preset of THEME_PRESETS) {
    assert.ok(preset.id && preset.label);
    assert.ok(!/nike|jordan|tatum|luka/i.test(`${preset.label} ${preset.brandName} ${preset.description}`));
    assert.ok(preset.bundleDiscountRate >= 0.05 && preset.bundleDiscountRate <= 0.3);

    const vars = getPresetCssVariables(preset.id);
    for (const token of REQUIRED_TOKENS) {
      assert.ok(typeof vars[token] === 'string' && vars[token].trim().length > 0, `Missing ${token} in ${preset.id}`);
    }

    const announcements = getAnnouncementMessages(preset.id);
    assert.ok(announcements.length >= 3);
    assert.ok(announcements.every((line) => typeof line === 'string' && line.trim().length > 0));
  }

  assert.equal(formatDiscountPercent(getThemePreset('quiet-luxury').bundleDiscountRate), '10%');
  assert.equal(formatDiscountPercent(getThemePreset('soft-minimal').bundleDiscountRate), '12%');
  assert.equal(formatDiscountPercent(getThemePreset('noir-architectural').bundleDiscountRate), '15%');
});
