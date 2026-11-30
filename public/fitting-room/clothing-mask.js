/**
 * Pure `_CCZONE` vertex-masking & layer occlusion logic matching `public/assets/models/clothing.json`.
 * Keeps covered skin and inner garment triangles hidden under higher layers so clothing never pokes through.
 */

export const BODY_ZONES = {
  feet: 1,
  legs: 2,
  hips: 4,
  torso: 8,
  coat: 16,
  underwear_m: 32,
  underwear_f: 64,
  bra: 128,
  shorts: 256,
  shirt: 512,
  hoodie: 1024,
  dress: 2048,
  jacket: 4096,
  boots: 8192,
};

export const CLOTHING_METADATA = {
  briefs: {
    id: 'briefs',
    file: 'clothing_briefs.glb',
    mesh: 'Cloth_briefs',
    slot: 'underwear',
    layer: 0,
    isUnderwear: true,
    hidesBodyZones: ['underwear_m'],
  },
  panties: {
    id: 'panties',
    file: 'clothing_panties.glb',
    mesh: 'Cloth_panties',
    slot: 'underwear',
    layer: 0,
    isUnderwear: true,
    hidesBodyZones: ['underwear_f'],
  },
  bra: {
    id: 'bra',
    file: 'clothing_bra.glb',
    mesh: 'Cloth_bra',
    slot: 'bra',
    layer: 0,
    isUnderwear: true,
    hidesBodyZones: ['bra'],
  },
  shoes: {
    id: 'shoes',
    file: 'clothing_shoes.glb',
    mesh: 'Cloth_shoes',
    slot: 'shoes',
    layer: 1,
    isUnderwear: false,
    hidesBodyZones: ['feet'],
  },
  boots: {
    id: 'boots',
    file: 'clothing_boots.glb',
    mesh: 'Cloth_boots',
    slot: 'shoes',
    layer: 1,
    isUnderwear: false,
    hidesBodyZones: ['boots'],
  },
  jeans: {
    id: 'jeans',
    file: 'clothing_jeans.glb',
    mesh: 'Cloth_jeans',
    slot: 'bottom',
    layer: 2,
    isUnderwear: false,
    hidesBodyZones: ['legs'],
  },
  shorts: {
    id: 'shorts',
    file: 'clothing_shorts.glb',
    mesh: 'Cloth_shorts',
    slot: 'bottom',
    layer: 2,
    isUnderwear: false,
    hidesBodyZones: ['shorts'],
  },
  skirt: {
    id: 'skirt',
    file: 'clothing_skirt.glb',
    mesh: 'Cloth_skirt',
    slot: 'bottom',
    layer: 2,
    isUnderwear: false,
    hidesBodyZones: ['hips'],
  },
  tshirt: {
    id: 'tshirt',
    file: 'clothing_tshirt.glb',
    mesh: 'Cloth_tshirt',
    slot: 'top',
    layer: 3,
    isUnderwear: false,
    hidesBodyZones: ['torso'],
  },
  shirt: {
    id: 'shirt',
    file: 'clothing_shirt.glb',
    mesh: 'Cloth_shirt',
    slot: 'top',
    layer: 3.5, // Fitted knit / long-sleeve layer worn cleanly over base tee
    isUnderwear: false,
    hidesBodyZones: ['shirt'],
    occludesMeshIds: ['tshirt'],
  },
  hoodie: {
    id: 'hoodie',
    file: 'clothing_hoodie.glb',
    mesh: 'Cloth_hoodie',
    slot: 'top',
    layer: 4,
    isUnderwear: false,
    hidesBodyZones: ['hoodie'],
    occludesMeshIds: ['tshirt'],
  },
  jacket: {
    id: 'jacket',
    file: 'clothing_jacket.glb',
    mesh: 'Cloth_jacket',
    slot: 'outerwear',
    layer: 4,
    isUnderwear: false,
    hidesBodyZones: ['jacket'],
  },
  trenchcoat: {
    id: 'trenchcoat',
    file: 'clothing_trenchcoat.glb',
    mesh: 'Cloth_trenchcoat',
    slot: 'outerwear',
    layer: 4,
    isUnderwear: false,
    hidesBodyZones: ['coat'],
  },
};

export function zonesToMask(zoneNames = []) {
  let mask = 0;
  for (const name of zoneNames) {
    mask |= BODY_ZONES[name] || 0;
  }
  return mask;
}

/**
 * Resolves all active worn `.glb` items for an outfit (including automatic base undergarments
 * so turning outer layers off always leaves a tasteful draped studio figure).
 */
export function resolveActiveWearSet({
  gender = 'women',
  entries = [],
  visibleRankMap = null,
  includeUnderwear = true,
} = {}) {
  const worn = [];

  if (includeUnderwear) {
    const underwearIds = gender === 'men' ? ['briefs'] : ['panties', 'bra'];
    for (const uid of underwearIds) {
      const meta = CLOTHING_METADATA[uid];
      if (meta) {
        worn.push({
          key: `underwear:${uid}`,
          clothingId: uid,
          meta,
          layer: meta.layer,
          hideMask: zonesToMask(meta.hidesBodyZones),
          product: null,
          spec: null,
          isUnderwear: true,
        });
      }
    }
  }

  for (const entry of entries) {
    if (!entry || !entry.spec || !entry.spec.clothingId) continue;
    const rank = entry.spec.layerRank;
    const vis = visibleRankMap ? visibleRankMap.get(rank) !== false : entry.visible !== false;
    if (!vis) continue;

    const meta = CLOTHING_METADATA[entry.spec.clothingId];
    if (!meta) continue;
    worn.push({
      key: entry.product.id,
      clothingId: meta.id,
      meta,
      layer: meta.layer,
      hideMask: zonesToMask(meta.hidesBodyZones),
      product: entry.product,
      spec: entry.spec,
      isUnderwear: false,
    });
  }

  worn.sort((a, b) => a.layer - b.layer);
  return worn;
}

/**
 * Bitmask of body skin triangles to hide underneath all currently visible garments.
 */
export function computeBodyHideMask(activeWearSet = []) {
  let mask = 0;
  for (const item of activeWearSet) {
    mask |= item.hideMask || 0;
  }
  return mask;
}

/**
 * Bitmask of inner garment triangles to hide underneath strictly higher-layer visible items.
 */
export function computeGarmentHideMask(itemLayer, activeWearSet = []) {
  let mask = 0;
  for (const other of activeWearSet) {
    if (other.layer > itemLayer) {
      mask |= other.hideMask || 0;
    }
  }
  return mask;
}

/**
 * Returns true if an inner closed garment (`tshirt`) is completely enclosed beneath an active
 * visible closed pullover (`hoodie` / `shirt`) so sternum/back geometry cannot z-fight.
 */
export function isGarmentOccludedByOuterTop(clothingId, activeWearSet = []) {
  for (const other of activeWearSet) {
    if (other.meta && Array.isArray(other.meta.occludesMeshIds) && other.meta.occludesMeshIds.includes(clothingId)) {
      return true;
    }
  }
  return false;
}

/**
 * Filters a Three.js BufferGeometry's triangle index buffer based on `_cczone` scalar vertex bitmasks.
 * Caches the pristine original index buffer on `geometry.userData.originalIndex` so toggling layers
 * back on restores all triangles cleanly without reloading the GLB.
 */
export function filterGeometryByZones(geometry, hideMask) {
  if (!geometry) {
    return { totalTris: 0, visibleTris: 0, hasTriangles: false };
  }

  const indexAttr = geometry.getIndex();
  const zoneAttr = geometry.getAttribute('_cczone') || geometry.getAttribute('_CCZONE');

  if (!indexAttr || !zoneAttr) {
    const count = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor((geometry.getAttribute('position')?.count || 0) / 3);
    return { totalTris: count, visibleTris: count, hasTriangles: count > 0 };
  }

  if (!geometry.userData.originalIndexArray) {
    geometry.userData.originalIndexArray = indexAttr.array.slice();
  }

  const orig = geometry.userData.originalIndexArray;
  const totalTris = Math.floor(orig.length / 3);

  if (!hideMask) {
    if (indexAttr.array.length !== orig.length) {
      geometry.setIndex(Array.from(orig));
    }
    return { totalTris, visibleTris: totalTris, hasTriangles: totalTris > 0 };
  }

  const zones = zoneAttr.array;
  const kept = [];
  for (let i = 0; i < orig.length; i += 3) {
    const a = orig[i];
    const b = orig[i + 1];
    const c = orig[i + 2];
    const shared = (zones[a] | 0) & (zones[b] | 0) & (zones[c] | 0);
    if ((shared & hideMask) === 0) {
      kept.push(a, b, c);
    }
  }

  geometry.setIndex(kept);
  const visibleTris = Math.floor(kept.length / 3);
  return { totalTris, visibleTris, hasTriangles: visibleTris > 0 };
}
