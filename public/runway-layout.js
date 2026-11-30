const MODEL_ASPECT = 0.5625;

export function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

export function computeStageMetrics({ vw, W, H }) {
  const isPhone = vw <= 749;
  const isCompact = vw > 749 && vw <= 1024;
  const fs = isPhone ? 1.12 : 1.08;
  const hy = isPhone
    ? Math.max(6, Math.round(H * 0.015))
    : Math.max(18, Math.round(H * 0.045));
  const topAir = isPhone
    ? Math.max(4, Math.round(H * 0.01))
    : Math.max(24, Math.round(H * 0.045));
  const minH = isPhone ? 140 : 160;
  const modelH = Math.max(minH, Math.round((H - hy - topAir) / fs));
  const hx = 0.5 * W;
  const axPct = `${((hx / Math.max(1, W)) * 100).toFixed(2)}%`;
  const modelW = modelH * MODEL_ASPECT;
  const unit = isPhone
    ? Math.max(100, Math.min(0.36 * W, 0.92 * modelW))
    : Math.max(120, 0.3 * W);

  return {
    isPhone,
    isCompact,
    fs,
    hy,
    modelH,
    modelW,
    hx,
    axPct,
    unit,
  };
}

export function computeBodyTransform({
  phi,
  step,
  W,
  H,
  modelH,
  hy,
  fs,
  isPhone,
  isCompact = false,
  isStill = false,
}) {
  const s = phi / step;
  const sl = Math.abs(s);

  if (isPhone) {
    const cx = 0.5 * W;
    const modelW = (modelH || H * 0.8) * MODEL_ASPECT;
    const offset1 = Math.min(0.39 * W, Math.max(118, 0.95 * modelW));
    const sinStep = Math.max(0.15, Math.sin(step));
    const rx = offset1 / sinStep;
    const x = cx + rx * Math.sin(phi);

    const sideScale = 0.64;
    const t1 = Math.pow(Math.min(sl, 1), 0.85);
    const scale =
      sl <= 1
        ? fs - (fs - sideScale) * t1
        : sideScale * Math.pow(0.76, sl - 1);

    const bottom = (hy || 8) + 20 * Math.min(sl, 2);

    let opacity =
      sl <= 1
        ? 1 - 0.38 * t1
        : Math.max(0, 0.62 * (1 - (sl - 1) / 0.65));
    if (isStill && sl < 0.02) {
      opacity = 0;
    }

    const blur = sl <= 1 ? 0.7 * sl : Math.min(0.7 + (sl - 1) * 1.8, 3.2);
    const brightness = 1 - 0.14 * Math.min(sl, 1);
    const z = Math.round((1.5 - Math.min(sl, 1.5)) * 600) + 200;

    return { x, bottom, scale, opacity, blur, brightness, z };
  }

  const cx = 0.5 * W;
  const R = 0.62 * W;
  const P = 1.65 * W;
  const floor = H - (hy || 28);
  const horizon = 0.36 * H;

  const zDepth = R * (1 - Math.cos(phi));
  const persp = P / (P + zDepth);
  const tCompact = Math.pow(Math.min(sl, 1), 0.85);
  let scale = persp * (1 + (fs - 1) * clamp(1 - sl, 0, 1));
  if (isCompact) {
    const compactSideScale = 0.78;
    scale =
      sl <= 1
        ? fs - (fs - compactSideScale) * tCompact
        : persp * (compactSideScale / Math.max(0.85, persp));
  }

  const x = cx + R * Math.sin(phi) * persp;
  const feet = horizon + (floor - horizon) * persp;
  const bottom = H - feet;
  const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
  let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
  let brightness = 1;
  if (isCompact) {
    opacity *= sl <= 1 ? 1 - 0.28 * tCompact : Math.max(0, 0.72 * (1 - (sl - 1) / 0.9));
    brightness = 1 - 0.12 * Math.min(sl, 1);
  }
  if (isStill && sl < 0.02) {
    opacity = 0;
  }
  const z = Math.round(scale * 1000);

  return { x, bottom, scale, opacity, blur, brightness, z };
}
