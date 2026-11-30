import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_COLLECTION_ITEMS, CATALOG_DATA } from '../catalog.js';
import {
  MORPH_DEFAULTS,
  MORPH_LIMITS,
  LIGHTING_PRESETS,
  CAMERA_PRESETS,
  GARMENT_3D_SPECS,
  HAIR_STYLES,
  POSE_PRESETS,
  FINISH_PRESETS,
  normalizeMorph,
  computeMakeHumanMorphWeights,
  getLightingPreset,
  getCameraPreset,
  getHairStyle,
  getPosePreset,
  getFinishPreset,
  resolveLookRecipe,
  computeLayerFitTransform,
} from './fit-math.js';

test('every single one of the 27 catalog SKUs has a matching CC0 GLB or bone-mounted accessory spec', () => {
  assert.equal(ALL_COLLECTION_ITEMS.length, 27);
  for (const item of ALL_COLLECTION_ITEMS) {
    const spec = GARMENT_3D_SPECS[item.id];
    assert.ok(spec, `Missing GARMENT_3D_SPECS entry for ${item.id}`);
    assert.equal(spec.layerRank, item.orderRank, `Layer rank mismatch on ${item.id}`);
    assert.ok(spec.clothingId || spec.accessoryType, `Missing clothingId/accessoryType for ${item.id}`);
    assert.ok(/^#[0-9a-fA-F]{6}$/.test(spec.baseColor), `Invalid baseColor hex on ${item.id}`);
  }
});

test('all 12 Women and Men looks resolve cleanly with ordered layer entries', () => {
  for (let i = 0; i < CATALOG_DATA.womenLooks.length; i++) {
    const recipe = resolveLookRecipe('women', i);
    assert.equal(recipe.gender, 'women');
    assert.equal(recipe.entries.length, CATALOG_DATA.womenLooks[i].products.length);
    for (let j = 1; j < recipe.entries.length; j++) {
      assert.ok(recipe.entries[j].spec.layerRank > recipe.entries[j - 1].spec.layerRank);
    }
  }
  for (let i = 0; i < CATALOG_DATA.looks.length; i++) {
    const recipe = resolveLookRecipe('men', i);
    assert.equal(recipe.gender, 'men');
    assert.equal(recipe.entries.length, CATALOG_DATA.looks[i].products.length);
    for (let j = 1; j < recipe.entries.length; j++) {
      assert.ok(recipe.entries[j].spec.layerRank > recipe.entries[j - 1].spec.layerRank);
    }
  }
});

test('resolveLookRecipe merges standalone focus accessory or garment override cleanly', () => {
  const withTote = resolveLookRecipe('women', 3, 'w-taupe-tote');
  assert.equal(withTote.entries.some((e) => e.product.id === 'w-taupe-tote'), true);
  assert.equal(withTote.entries.length, 5);

  const withHoodie = resolveLookRecipe('men', 0, 'hoodie-black');
  assert.equal(withHoodie.entries.some((e) => e.product.id === 'hoodie-black'), true);
  assert.equal(withHoodie.entries.some((e) => e.product.id === 'sweatshirt'), false);
});

test('normalizeMorph clamps extreme inputs to safe studio bounds and respects edition defaults', () => {
  const wDefault = normalizeMorph({}, 'women');
  const mDefault = normalizeMorph({}, 'men');
  assert.equal(wDefault.heightCm, MORPH_DEFAULTS.women.heightCm);
  assert.equal(mDefault.heightCm, MORPH_DEFAULTS.men.heightCm);
  assert.ok(mDefault.shoulder > wDefault.shoulder);

  const clampedLow = normalizeMorph({ heightCm: 90, shoulder: 0.2, waist: 0.1, hip: 0.1 }, 'women');
  assert.equal(clampedLow.heightCm, MORPH_LIMITS.heightCm.min);
  assert.equal(clampedLow.shoulder, MORPH_LIMITS.shoulder.min);
  assert.equal(clampedLow.waist, MORPH_LIMITS.waist.min);
  assert.equal(clampedLow.hip, MORPH_LIMITS.hip.min);

  const clampedHigh = normalizeMorph({ heightCm: 250, shoulder: 3, waist: 3, hip: 3 }, 'men');
  assert.equal(clampedHigh.heightCm, MORPH_LIMITS.heightCm.max);
  assert.equal(clampedHigh.shoulder, MORPH_LIMITS.shoulder.max);
  assert.equal(clampedHigh.waist, MORPH_LIMITS.waist.max);
  assert.equal(clampedHigh.hip, MORPH_LIMITS.hip.max);
});

test('computeMakeHumanMorphWeights generates accurate gender, height, and bilinear corr_* weights', () => {
  const tallWoman = computeMakeHumanMorphWeights({ heightCm: 185, shoulder: 1.12, waist: 1.10, hip: 1.08 }, 'women');
  assert.equal(tallWoman.gender_female, 1);
  assert.equal(tallWoman.gender_male, 0);
  assert.ok(tallWoman.height_tall > 0.3 && tallWoman.height_tall <= 1);
  assert.equal(tallWoman.height_short, 0);
  assert.ok(tallWoman.muscle_max > 0);
  assert.ok(tallWoman.weight_max > 0);
  assert.equal(
    tallWoman.corr_gender_female__weight_max,
    Number((tallWoman.gender_female * tallWoman.weight_max).toFixed(4))
  );

  const shortMan = computeMakeHumanMorphWeights({ heightCm: 162, shoulder: 0.88, waist: 0.84, hip: 0.86 }, 'men');
  assert.equal(shortMan.gender_male, 1);
  assert.equal(shortMan.gender_female, 0);
  assert.ok(shortMan.height_short > 0.2 && shortMan.height_short <= 1);
  assert.equal(shortMan.height_tall, 0);
  assert.ok(shortMan.muscle_min > 0);
  assert.ok(shortMan.weight_min > 0);
});

test('computeLayerFitTransform grounds footwear flush at plinthTopY and maintains monotonic layer heights', () => {
  const morph = normalizeMorph({ heightCm: 180, shoulder: 1.05, waist: 0.95, hip: 1.02 }, 'women');
  const plinthY = 0.04;
  const shoe = computeLayerFitTransform(1, morph, plinthY);
  const bottom = computeLayerFitTransform(2, morph, plinthY);
  const top = computeLayerFitTransform(3, morph, plinthY);
  const acc = computeLayerFitTransform(5, morph, plinthY);

  assert.equal(shoe.y, plinthY);
  assert.ok(bottom.y > shoe.y);
  assert.ok(top.y > bottom.y);
  assert.ok(acc.y > top.y);
});

test('lighting, camera, hair, pose, and finish presets resolve safely with unknown fallbacks', () => {
  assert.equal(LIGHTING_PRESETS.length, 3);
  assert.equal(getLightingPreset('warm').id, 'warm');
  assert.equal(getLightingPreset('nonexistent').id, 'studio');
  assert.equal(getCameraPreset('footwear').id, 'footwear');
  assert.equal(getCameraPreset('missing').id, CAMERA_PRESETS.full.id);
  assert.equal(HAIR_STYLES.length, 5);
  assert.equal(getHairStyle('bob02').id, 'bob02');
  assert.equal(getHairStyle('missing', 'men').id, 'short02');
  assert.equal(POSE_PRESETS.length, 4);
  assert.equal(getPosePreset('walk').id, 'walk');
  assert.equal(getPosePreset('unknown').id, 'idle_breathe');
  assert.equal(FINISH_PRESETS.length, 4);
  assert.equal(getFinishPreset('couture_bisque').id, 'couture_bisque');
});
