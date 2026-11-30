import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BODY_ZONES,
  resolveActiveWearSet,
  computeBodyHideMask,
  computeGarmentHideMask,
  isGarmentOccludedByOuterTop,
  filterGeometryByZones,
} from './clothing-mask.js';
import { resolveLookRecipe } from './fit-math.js';
import { computeMorphedWorldJoints } from './skeleton-rig.js';

test('resolveActiveWearSet includes edition underwear and strips toggled-off layers', () => {
  const recipe = resolveLookRecipe('women', 0); // loafers(shoes), trousers(jeans), tank(tshirt), blazer(jacket)
  const vis = new Map([
    [1, true],
    [2, true],
    [3, true],
    [4, false], // blazer toggled OFF
  ]);
  const active = resolveActiveWearSet({ gender: 'women', entries: recipe.entries, visibleRankMap: vis });
  const ids = active.map((a) => a.clothingId);
  assert.ok(ids.includes('panties'));
  assert.ok(ids.includes('bra'));
  assert.ok(ids.includes('shoes'));
  assert.ok(ids.includes('jeans'));
  assert.ok(ids.includes('tshirt'));
  assert.equal(ids.includes('jacket'), false);
});

test('computeBodyHideMask and computeGarmentHideMask properly respect layer ordering', () => {
  const recipe = resolveLookRecipe('men', 0); // sneakers(shoes), denim(jeans), tee(tshirt), rib knit(shirt)
  const active = resolveActiveWearSet({ gender: 'men', entries: recipe.entries });

  const bodyMask = computeBodyHideMask(active);
  assert.ok((bodyMask & BODY_ZONES.feet) !== 0);
  assert.ok((bodyMask & BODY_ZONES.legs) !== 0);
  assert.ok((bodyMask & BODY_ZONES.torso) !== 0);
  assert.ok((bodyMask & BODY_ZONES.shirt) !== 0);
  assert.ok((bodyMask & BODY_ZONES.underwear_m) !== 0);

  // Briefs (layer 0) see jeans (layer 2) + tshirt (layer 3)
  const briefsHide = computeGarmentHideMask(0, active);
  assert.ok((briefsHide & BODY_ZONES.legs) !== 0);

  // Shirt (layer 3.5) is the outermost layer, so nothing hides it
  const shirtHide = computeGarmentHideMask(3.5, active);
  assert.equal(shirtHide, 0);
});

test('filterGeometryByZones removes occluded triangles cleanly and restores them when hideMask returns to 0', () => {
  // Fake BufferGeometry-like stub matching Three.js API
  let currentIndex = [0, 1, 2, 3, 4, 5];
  const zones = new Float32Array([
    BODY_ZONES.legs, BODY_ZONES.legs, BODY_ZONES.legs, // tri 0 completely covered by legs
    0, 0, BODY_ZONES.legs, // tri 1 mostly uncovered (head/neck border)
  ]);

  const stubGeo = {
    userData: {},
    getIndex() {
      return { array: new Uint16Array(currentIndex), count: currentIndex.length };
    },
    setIndex(arr) {
      currentIndex = arr;
    },
    getAttribute(name) {
      if (name === '_cczone') return { array: zones };
      return null;
    },
  };

  const hiddenRes = filterGeometryByZones(stubGeo, BODY_ZONES.legs);
  assert.equal(hiddenRes.totalTris, 2);
  assert.equal(hiddenRes.visibleTris, 1);
  assert.deepEqual(currentIndex, [3, 4, 5]);

  const restoredRes = filterGeometryByZones(stubGeo, 0);
  assert.equal(restoredRes.totalTris, 2);
  assert.equal(restoredRes.visibleTris, 2);
  assert.deepEqual(currentIndex, [0, 1, 2, 3, 4, 5]);
});

test('computeMorphedWorldJoints adds weighted deltas accurately onto rest joints', () => {
  const sampleJoints = {
    bones: {
      Root: [0, 0, 0],
      head: [0, 1.5, 0.04],
    },
    morphs: {
      height_tall: {
        head: [0, 0.6, 0],
      },
    },
  };
  const out = computeMorphedWorldJoints(sampleJoints, { height_tall: 0.5 });
  assert.deepEqual(out.Root, [0, 0, 0]);
  assert.ok(Math.abs(out.head[1] - 1.8) < 1e-6);
});

test('isGarmentOccludedByOuterTop hides tshirt under closed hoodie or knit pullover but leaves it visible under open blazer', () => {
  const menHoodieRecipe = resolveLookRecipe('men', 5); // Look 06: tee + hoodie
  const activeFull = resolveActiveWearSet({ gender: 'men', entries: menHoodieRecipe.entries });
  assert.equal(isGarmentOccludedByOuterTop('tshirt', activeFull), true);
  assert.equal(isGarmentOccludedByOuterTop('hoodie', activeFull), false);

  const visNoHoodie = new Map([[1, true], [2, true], [3, true], [4, false]]);
  const activeNoHoodie = resolveActiveWearSet({
    gender: 'men',
    entries: menHoodieRecipe.entries,
    visibleRankMap: visNoHoodie,
  });
  assert.equal(isGarmentOccludedByOuterTop('tshirt', activeNoHoodie), false);

  const womenBlazerRecipe = resolveLookRecipe('women', 0); // Look 01: tank + open jacket
  const activeBlazer = resolveActiveWearSet({ gender: 'women', entries: womenBlazerRecipe.entries });
  assert.equal(isGarmentOccludedByOuterTop('tshirt', activeBlazer), false);
});

