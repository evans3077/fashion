import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStageMetrics, computeBodyTransform } from './runway-layout.js';

const STEP = (2 * Math.PI) / 12;

test('computeStageMetrics centers active look at 50% on mobile and small screens', () => {
  for (const vw of [320, 390, 480, 749, 768, 900, 1440]) {
    const W = vw <= 749 ? vw : vw - 320;
    const H = vw <= 749 ? 360 : 580;
    const m = computeStageMetrics({ vw, W, H });
    assert.equal(m.hx, 0.5 * W, `expected centered hero at vw=${vw}`);
    assert.equal(m.axPct, '50.00%');
    assert.ok(m.fs > 1, `expected active look scale > 1 at vw=${vw}`);
  }
});

test('mobile layout places active model larger and centered while prev/next previews peek symmetrically and dim', () => {
  const vw = 390;
  const W = 390;
  const H = 360;
  const m = computeStageMetrics({ vw, W, H });

  const center = computeBodyTransform({
    phi: 0,
    step: STEP,
    W,
    H,
    modelH: m.modelH,
    hy: m.hy,
    fs: m.fs,
    isPhone: true,
    isStill: false,
  });

  const prev = computeBodyTransform({
    phi: -STEP,
    step: STEP,
    W,
    H,
    modelH: m.modelH,
    hy: m.hy,
    fs: m.fs,
    isPhone: true,
    isStill: true,
  });

  const next = computeBodyTransform({
    phi: STEP,
    step: STEP,
    W,
    H,
    modelH: m.modelH,
    hy: m.hy,
    fs: m.fs,
    isPhone: true,
    isStill: true,
  });

  const far = computeBodyTransform({
    phi: 2 * STEP,
    step: STEP,
    W,
    H,
    modelH: m.modelH,
    hy: m.hy,
    fs: m.fs,
    isPhone: true,
    isStill: true,
  });

  assert.equal(center.x, W / 2);
  assert.equal(center.blur, 0);
  assert.equal(center.brightness, 1);

  assert.ok(Math.abs(prev.x + next.x - W) < 0.01, 'prev and next must mirror symmetrically around stage center');
  assert.ok(prev.x < center.x && next.x > center.x);
  assert.equal(prev.scale, next.scale);
  assert.ok(prev.scale < center.scale * 0.72, 'flanking previews must scale down clearly relative to active model');
  assert.equal(prev.opacity, next.opacity);
  assert.ok(prev.opacity >= 0.5 && prev.opacity < 0.75, 'flanking previews must stay tappable (>=0.5) while slightly dimmed');
  assert.ok(prev.brightness < 1 && prev.brightness === next.brightness);
  assert.ok(prev.blur > 0 && prev.blur === next.blur);
  assert.ok(prev.z < center.z && prev.z === next.z);

  const previewHalfW = (m.modelW * prev.scale) / 2;
  assert.ok(prev.x + previewHalfW > 40, 'left preview should peek meaningfully into viewport');
  assert.ok(next.x - previewHalfW < W - 40, 'right preview should peek meaningfully into viewport');

  assert.equal(far.opacity, 0, 'items beyond adjacent previews fade out cleanly on mobile');
});

test('compact tablet layout (750-1024px) scales down and dims flanking previews symmetrically', () => {
  const m = computeStageMetrics({ vw: 820, W: 500, H: 560 });
  assert.equal(m.isCompact, true);
  const prev = computeBodyTransform({
    phi: -STEP,
    step: STEP,
    W: 500,
    H: 560,
    modelH: m.modelH,
    hy: m.hy,
    fs: m.fs,
    isPhone: false,
    isCompact: true,
    isStill: true,
  });
  const next = computeBodyTransform({
    phi: STEP,
    step: STEP,
    W: 500,
    H: 560,
    modelH: m.modelH,
    hy: m.hy,
    fs: m.fs,
    isPhone: false,
    isCompact: true,
    isStill: true,
  });
  assert.ok(Math.abs(prev.x + next.x - 500) < 0.01);
  assert.ok(prev.scale < 0.85);
  assert.ok(prev.opacity < 0.85);
  assert.ok(prev.brightness < 1);
});
