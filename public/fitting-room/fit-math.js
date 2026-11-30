import { CATALOG_DATA, ALL_COLLECTION_ITEMS } from '../catalog.js';

export const MORPH_DEFAULTS = {
  women: {
    heightCm: 174,
    shoulder: 0.96,
    waist: 0.94,
    hip: 1.03,
  },
  men: {
    heightCm: 184,
    shoulder: 1.07,
    waist: 1.01,
    hip: 0.98,
  },
};

export const MORPH_LIMITS = {
  heightCm: { min: 158, max: 196 },
  shoulder: { min: 0.85, max: 1.18 },
  waist: { min: 0.80, max: 1.20 },
  hip: { min: 0.82, max: 1.22 },
};

export const LIGHTING_PRESETS = [
  {
    id: 'studio',
    label: 'Daylight Gallery',
    bgHex: '#F3EFEA',
    fogHex: '#F3EFEA',
    keyColor: '#FFF7EC',
    keyIntensity: 2.35,
    hemiSky: '#DCE6F2',
    hemiGround: '#B8A895',
    hemiIntensity: 1.05,
    rimColor: '#EEF4FC',
    rimIntensity: 1.05,
    exposure: 1.1,
  },
  {
    id: 'warm',
    label: 'Warm Golden Hour',
    bgHex: '#F2E7D8',
    fogHex: '#F2E7D8',
    keyColor: '#FFCF99',
    keyIntensity: 2.65,
    hemiSky: '#F7DEC0',
    hemiGround: '#9E7D5C',
    hemiIntensity: 0.95,
    rimColor: '#FFD9A8',
    rimIntensity: 1.15,
    exposure: 1.12,
  },
  {
    id: 'noir',
    label: 'Noir Runway',
    bgHex: '#1D1B1A',
    fogHex: '#1D1B1A',
    keyColor: '#F5EFE6',
    keyIntensity: 2.85,
    hemiSky: '#637384',
    hemiGround: '#24201E',
    hemiIntensity: 0.72,
    rimColor: '#D6E4FF',
    rimIntensity: 1.65,
    exposure: 1.16,
  },
];

export const CAMERA_PRESETS = {
  full: {
    id: 'full',
    label: 'Full Look',
    position: [0.54, 1.02, 5.15],
    target: [0, 0.45, 0],
  },
  upper: {
    id: 'upper',
    label: 'Upper Tailoring',
    position: [0.34, 1.38, 1.85],
    target: [0, 1.24, 0],
  },
  lower: {
    id: 'lower',
    label: 'Trousers & Drape',
    position: [0.42, 0.72, 2.05],
    target: [0, 0.56, 0],
  },
  footwear: {
    id: 'footwear',
    label: '01 · Footwear',
    position: [0.62, 0.28, 1.28],
    target: [0, 0.14, 0.04],
  },
};

export const HAIR_STYLES = [
  { id: 'long01', label: 'Long Waves', file: 'hair_long01.glb', defaultColor: '#3B281D' },
  { id: 'bob02', label: 'Architectural Bob', file: 'hair_bob02.glb', defaultColor: '#2B2019' },
  { id: 'ponytail01', label: 'Sleek Ponytail', file: 'hair_ponytail01.glb', defaultColor: '#3D2B1F' },
  { id: 'short02', label: 'Textured Crop', file: 'hair_short02.glb', defaultColor: '#2D221B' },
  { id: 'short04', label: 'Sleek Short', file: 'hair_short04.glb', defaultColor: '#1E1B18' },
];

export const POSE_PRESETS = [
  { id: 'idle_breathe', label: 'Runway Stance', file: 'animations/idle_breathe.json', speed: 1.0 },
  { id: 'idle_look', label: 'Editorial Pose', file: 'animations/idle_look.json', speed: 1.0 },
  { id: 'walk', label: 'Runway Walk', file: 'animations/walk.json', speed: 0.88 },
  { id: 'rest', label: 'Atelier A-Pose', file: null, speed: 0 },
];

export const FINISH_PRESETS = [
  { id: 'studio_model', label: 'Studio Model', skinHex: '#E0B59A' },
  { id: 'olive', label: 'Warm Olive', skinHex: '#C59272' },
  { id: 'deep', label: 'Deep Espresso', skinHex: '#734B36' },
  { id: 'couture_bisque', label: 'Couture Bisque', skinHex: '#EAE3D8' },
];

export function getDefaultHairId(gender = 'women') {
  return gender === 'men' ? 'short02' : 'long01';
}

// Maps every catalog SKU to its CC0 rigged .glb garment / accessory + PBR fabric weave
export const GARMENT_3D_SPECS = {
  // Men's 01 Footwear
  'tatum-5-orbit-copy': {
    layerRank: 1,
    archetype: 'footwear-sneaker',
    clothingId: 'shoes',
    materialType: 'leather',
    baseColor: '#8F9196',
    accentColor: '#ECE9E2',
  },
  'tatum-5-orbit': {
    layerRank: 1,
    archetype: 'footwear-sneaker',
    clothingId: 'shoes',
    materialType: 'nubuck',
    baseColor: '#C4B69F',
    accentColor: '#DFD6C7',
  },
  'air-jordan-12-retro-copy': {
    layerRank: 1,
    archetype: 'footwear-sneaker',
    clothingId: 'shoes',
    materialType: 'leather',
    baseColor: '#393836',
    accentColor: '#1F1E1D',
  },
  // Men's 02 Bottoms
  'relaxed-wash-denim': {
    layerRank: 2,
    archetype: 'bottom-denim',
    clothingId: 'jeans',
    materialType: 'selvedge-denim',
    baseColor: '#4B698B',
    accentColor: '#B89B72',
  },
  'wide-espresso-trousers': {
    layerRank: 2,
    archetype: 'bottom-trousers',
    clothingId: 'jeans',
    materialType: 'wool-twill',
    baseColor: '#4D392E',
    accentColor: '#2B1F19',
  },
  'charcoal-wide-trousers': {
    layerRank: 2,
    archetype: 'bottom-trousers',
    clothingId: 'jeans',
    materialType: 'wool-twill',
    baseColor: '#3B3C3E',
    accentColor: '#242527',
  },
  // Men's 03 Tee
  tshirt: {
    layerRank: 3,
    archetype: 'top-tee',
    clothingId: 'tshirt',
    materialType: 'cotton-jersey',
    baseColor: '#F3F2EE',
    accentColor: '#E2DFD7',
  },
  // Men's 04 Knits & Hoodies
  sweatshirt: {
    layerRank: 4,
    archetype: 'outer-knit',
    clothingId: 'shirt',
    materialType: 'ribbed-knit',
    baseColor: '#383736',
    accentColor: '#292827',
  },
  'sweatshirt-plus': {
    layerRank: 4,
    archetype: 'outer-knit',
    clothingId: 'shirt',
    materialType: 'merino-knit',
    baseColor: '#63614E',
    accentColor: '#4E4C3C',
  },
  'hoodie-black': {
    layerRank: 4,
    archetype: 'outer-hoodie',
    clothingId: 'hoodie',
    materialType: 'loopback-fleece',
    baseColor: '#1E1D1C',
    accentColor: '#3A3836',
  },
  hoodie: {
    layerRank: 4,
    archetype: 'outer-hoodie',
    clothingId: 'hoodie',
    materialType: 'loopback-fleece',
    baseColor: '#B2AFA9',
    accentColor: '#8F8C85',
  },
  // Men's 05 Headwear (bone-mounted onto animated head)
  'utility-twill-cap': {
    layerRank: 5,
    archetype: 'acc-cap',
    clothingId: null,
    accessoryType: 'cap',
    materialType: 'gabardine-twill',
    baseColor: '#5D5D4F',
    accentColor: '#9A8866',
  },
  'ribbed-knit-marvin': {
    layerRank: 5,
    archetype: 'acc-beanie',
    clothingId: null,
    accessoryType: 'beanie',
    materialType: 'ribbed-knit',
    baseColor: '#C5BDB0',
    accentColor: '#B2AA9C',
  },
  // Women's 01 Footwear
  'w-espresso-loafers': {
    layerRank: 1,
    archetype: 'footwear-loafer',
    clothingId: 'shoes',
    materialType: 'leather',
    baseColor: '#3D271E',
    accentColor: '#221510',
  },
  'w-ankle-boots': {
    layerRank: 1,
    archetype: 'footwear-boot',
    clothingId: 'boots',
    materialType: 'leather',
    baseColor: '#1D1B1A',
    accentColor: '#3A3430',
  },
  'w-court-sneakers': {
    layerRank: 1,
    archetype: 'footwear-sneaker',
    clothingId: 'shoes',
    materialType: 'leather',
    baseColor: '#ECE9E2',
    accentColor: '#D6CFC4',
  },
  // Women's 02 Bottoms
  'w-cream-trousers': {
    layerRank: 2,
    archetype: 'bottom-trousers',
    clothingId: 'jeans',
    materialType: 'wool-twill',
    baseColor: '#EFECE6',
    accentColor: '#CFC8BC',
  },
  'w-satin-maxi-skirt': {
    layerRank: 2,
    archetype: 'bottom-skirt',
    clothingId: 'skirt',
    materialType: 'silk-satin',
    baseColor: '#4D3328',
    accentColor: '#36221A',
  },
  'w-relaxed-denim': {
    layerRank: 2,
    archetype: 'bottom-denim',
    clothingId: 'jeans',
    materialType: 'selvedge-denim',
    baseColor: '#6383A6',
    accentColor: '#8B7961',
  },
  'w-charcoal-trousers': {
    layerRank: 2,
    archetype: 'bottom-trousers',
    clothingId: 'jeans',
    materialType: 'wool-twill',
    baseColor: '#3E4044',
    accentColor: '#28292C',
  },
  // Women's 03 Base Layers
  'w-ivory-ribbed-tank': {
    layerRank: 3,
    archetype: 'top-tank',
    clothingId: 'tshirt',
    materialType: 'ribbed-knit',
    baseColor: '#F2EDE3',
    accentColor: '#E3DDD1',
  },
  'w-boxy-black-tee': {
    layerRank: 3,
    archetype: 'top-tee',
    clothingId: 'tshirt',
    materialType: 'cotton-jersey',
    baseColor: '#1C1B1A',
    accentColor: '#2D2B29',
  },
  // Women's 04 Knits & Outerwear
  'w-burgundy-merino-knit': {
    layerRank: 4,
    archetype: 'outer-knit',
    clothingId: 'shirt',
    materialType: 'merino-knit',
    baseColor: '#5D1E27',
    accentColor: '#43141B',
  },
  'w-oatmeal-cardigan': {
    layerRank: 4,
    archetype: 'outer-cardigan',
    clothingId: 'jacket',
    materialType: 'merino-knit',
    baseColor: '#C8BEB0',
    accentColor: '#47362A',
  },
  'w-charcoal-blazer': {
    layerRank: 4,
    archetype: 'outer-blazer',
    clothingId: 'jacket',
    materialType: 'wool-twill',
    baseColor: '#3B3B3D',
    accentColor: '#242426',
  },
  'w-olive-trench': {
    layerRank: 4,
    archetype: 'outer-trench',
    clothingId: 'trenchcoat',
    materialType: 'gabardine-twill',
    baseColor: '#6B6554',
    accentColor: '#3B3529',
  },
  // Women's 05 Accessories (bone-mounted onto right shoulder/arm)
  'w-taupe-tote': {
    layerRank: 5,
    archetype: 'acc-tote',
    clothingId: null,
    accessoryType: 'tote',
    materialType: 'leather',
    baseColor: '#8C7D6B',
    accentColor: '#C5A86E',
  },
};

export function clampNum(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return n < min ? min : n > max ? max : n;
}

export function normalizeMorph(input = {}, gender = 'women') {
  const base = gender === 'men' ? MORPH_DEFAULTS.men : MORPH_DEFAULTS.women;
  const heightCm = clampNum(
    input.heightCm ?? base.heightCm,
    MORPH_LIMITS.heightCm.min,
    MORPH_LIMITS.heightCm.max
  );
  const shoulder = clampNum(
    input.shoulder ?? base.shoulder,
    MORPH_LIMITS.shoulder.min,
    MORPH_LIMITS.shoulder.max
  );
  const waist = clampNum(
    input.waist ?? base.waist,
    MORPH_LIMITS.waist.min,
    MORPH_LIMITS.waist.max
  );
  const hip = clampNum(
    input.hip ?? base.hip,
    MORPH_LIMITS.hip.min,
    MORPH_LIMITS.hip.max
  );

  const heightScale = Number((heightCm / 176).toFixed(4));
  return {
    gender: gender === 'men' ? 'men' : 'women',
    heightCm: Math.round(heightCm),
    heightScale,
    shoulder: Number(shoulder.toFixed(3)),
    waist: Number(waist.toFixed(3)),
    hip: Number(hip.toFixed(3)),
  };
}

/**
 * Converts our 4 studio sizing controls + edition into exact MakeHuman GLB morph target weights
 * including all bilinear `corr_<a>__<b>` corrective terms.
 */
export function computeMakeHumanMorphWeights(morphInput = {}, gender = 'women') {
  const m = normalizeMorph(morphInput, gender || morphInput?.gender || 'women');
  const isMale = m.gender === 'men';

  // Head bone sits at 1.515m neutral; gender_female lowers crown to ~1.61m, gender_male raises crown to ~1.74m.
  const baseCrownM = isMale ? 1.74 : 1.61;
  const deltaM = m.heightCm / 100 - baseCrownM;
  const heightTall = deltaM > 0 ? clampNum(deltaM / 0.668, 0, 1) : 0;
  const heightShort = deltaM < 0 ? clampNum(-deltaM / 0.343, 0, 1) : 0;

  // Shoulders -> muscle axis
  const shoulderDelta = (m.shoulder - 1.0) / 0.18;
  const muscleMax = shoulderDelta > 0 ? clampNum(shoulderDelta * 0.85, 0, 1) : 0;
  const muscleMin = shoulderDelta < 0 ? clampNum(-shoulderDelta * 0.85, 0, 1) : 0;

  // Waist & hip average -> weight axis + hourglass/proportion adjustment
  const bulkDelta = ((m.waist - 1.0) * 0.65 + (m.hip - 1.0) * 0.35) / 0.20;
  const weightMax = bulkDelta > 0 ? clampNum(bulkDelta * 0.78, 0, 1) : 0;
  const weightMin = bulkDelta < 0 ? clampNum(-bulkDelta * 0.78, 0, 1) : 0;

  // Curve emphasis (hip wider than waist)
  const curveDiff = clampNum((m.hip - m.waist) * 1.4, -1, 1);

  const primary = {
    gender_female: isMale ? 0 : 1,
    gender_male: isMale ? 1 : 0,
    age_child: 0,
    age_old: 0,
    height_tall: Number(heightTall.toFixed(4)),
    height_short: Number(heightShort.toFixed(4)),
    muscle_max: Number(muscleMax.toFixed(4)),
    muscle_min: Number(muscleMin.toFixed(4)),
    weight_max: Number(weightMax.toFixed(4)),
    weight_min: Number(weightMin.toFixed(4)),
    proportions_ideal: isMale ? 0.15 : 0.25,
    proportions_uncommon: curveDiff > 0.12 ? Number(((curveDiff - 0.12) * 0.35).toFixed(4)) : 0,
    breast_cup_min: isMale ? 0 : (curveDiff < -0.1 ? clampNum(-curveDiff * 0.3, 0, 0.45) : 0.12),
    breast_cup_max: isMale ? 0 : (curveDiff > 0.15 ? clampNum((curveDiff - 0.15) * 0.45, 0, 0.4) : 0),
    breast_firm_min: 0,
    breast_firm_max: isMale ? 0 : 0.2,
  };

  // Populate corrective bilinear morph pairs (`corr_<a>__<b>`) matching MakeHuman export order
  const corrPairs = [
    ['gender_female', 'age_child'],
    ['gender_female', 'age_old'],
    ['gender_male', 'age_child'],
    ['gender_male', 'age_old'],
    ['weight_min', 'muscle_min'],
    ['weight_min', 'muscle_max'],
    ['weight_max', 'muscle_min'],
    ['weight_max', 'muscle_max'],
    ['gender_female', 'muscle_min'],
    ['gender_female', 'muscle_max'],
    ['gender_male', 'muscle_min'],
    ['gender_male', 'muscle_max'],
    ['gender_female', 'weight_min'],
    ['gender_female', 'weight_max'],
    ['gender_male', 'weight_min'],
    ['gender_male', 'weight_max'],
    ['breast_cup_min', 'breast_firm_min'],
    ['breast_cup_min', 'breast_firm_max'],
    ['breast_cup_max', 'breast_firm_min'],
    ['breast_cup_max', 'breast_firm_max'],
    ['breast_cup_min', 'age_child'],
    ['breast_cup_min', 'age_old'],
    ['breast_cup_max', 'age_child'],
    ['breast_cup_max', 'age_old'],
    ['breast_cup_min', 'muscle_min'],
    ['breast_cup_min', 'muscle_max'],
    ['breast_cup_max', 'muscle_min'],
    ['breast_cup_max', 'muscle_max'],
    ['breast_firm_min', 'age_child'],
    ['breast_firm_min', 'age_old'],
    ['breast_firm_max', 'age_child'],
    ['breast_firm_max', 'age_old'],
  ];

  const weights = { ...primary };
  for (const [a, b] of corrPairs) {
    weights[`corr_${a}__${b}`] = Number(((primary[a] || 0) * (primary[b] || 0)).toFixed(4));
  }
  return weights;
}

export function getLightingPreset(id) {
  return LIGHTING_PRESETS.find((p) => p.id === id) || LIGHTING_PRESETS[0];
}

export function getCameraPreset(id) {
  return CAMERA_PRESETS[id] || CAMERA_PRESETS.full;
}

export function getHairStyle(id, gender = 'women') {
  return HAIR_STYLES.find((h) => h.id === id)
    || HAIR_STYLES.find((h) => h.id === getDefaultHairId(gender))
    || HAIR_STYLES[0];
}

export function getPosePreset(id) {
  return POSE_PRESETS.find((p) => p.id === id) || POSE_PRESETS[0];
}

export function getFinishPreset(id) {
  return FINISH_PRESETS.find((f) => f.id === id) || FINISH_PRESETS[0];
}

export function resolveLookRecipe(gender = 'women', lookIdx = 0, focusProductId = null) {
  const edition = gender === 'men' ? 'men' : 'women';
  const looks = edition === 'men' ? CATALOG_DATA.looks : CATALOG_DATA.womenLooks;
  const clampedIdx = Number.isInteger(lookIdx)
    ? Math.max(0, Math.min(looks.length - 1, lookIdx))
    : 0;
  const look = looks[clampedIdx] || looks[0];
  const byId = new Map(ALL_COLLECTION_ITEMS.map((it) => [it.id, it]));

  const entries = [];
  for (const pid of look.products) {
    const item = byId.get(pid);
    const spec = GARMENT_3D_SPECS[pid];
    if (!item || !spec) continue;
    entries.push({
      product: item,
      spec,
      swatchIndex: 0,
      visible: true,
    });
  }

  if (focusProductId && byId.has(focusProductId) && GARMENT_3D_SPECS[focusProductId]) {
    const focusItem = byId.get(focusProductId);
    const focusSpec = GARMENT_3D_SPECS[focusProductId];
    const existingIdx = entries.findIndex((e) => e.spec.layerRank === focusSpec.layerRank);
    if (existingIdx >= 0) {
      entries[existingIdx] = {
        product: focusItem,
        spec: focusSpec,
        swatchIndex: 0,
        visible: true,
      };
    } else {
      entries.push({
        product: focusItem,
        spec: focusSpec,
        swatchIndex: 0,
        visible: true,
      });
    }
  }

  entries.sort((a, b) => a.spec.layerRank - b.spec.layerRank);

  return {
    gender: edition,
    lookIdx: clampedIdx,
    look,
    entries,
  };
}

export function computeLayerFitTransform(layerRank, morphInput, plinthTopY = 0.04) {
  const m = normalizeMorph(morphInput, morphInput?.gender || 'women');
  const h = m.heightScale;
  const rank = Number(layerRank) || 3;

  const anchors = {
    1: plinthTopY,
    2: plinthTopY + 0.02 * h,
    3: plinthTopY + 0.88 * h,
    4: plinthTopY + 0.88 * h,
    5: plinthTopY + 1.56 * h,
  };

  let scaleX = 1;
  let scaleZ = 1;
  if (rank === 1) {
    scaleX = 0.96 + (m.hip - 1) * 0.15;
  } else if (rank === 2) {
    scaleX = m.hip;
    scaleZ = 0.92 + (m.waist - 1) * 0.45 + (m.hip - 1) * 0.35;
  } else if (rank === 3 || rank === 4) {
    scaleX = (m.shoulder * 0.65 + m.waist * 0.35) * (rank === 4 ? 1.04 : 1.0);
    scaleZ = 0.94 + (m.waist - 1) * 0.55 + (m.shoulder - 1) * 0.25;
  } else if (rank === 5) {
    scaleX = m.shoulder;
  }

  return {
    y: Number((anchors[rank] ?? plinthTopY).toFixed(4)),
    scale: [Number(scaleX.toFixed(4)), Number(h.toFixed(4)), Number(scaleZ.toFixed(4))],
  };
}
