import * as THREE from 'three';
import { getFinishPreset } from './fit-math.js';

const bumpCache = new Map();
const albedoDetailCache = new Map();
let contactShadowTexture = null;

function createPRNG(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d'), size };
}

function finalizeTexture(canvas, { isColor = false, repeat = [4, 4], maxAnisotropy = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = Math.max(1, maxAnisotropy || 1);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates paired neutral weave micro-detail albedo and grayscale bump height map
 * for cloth, knitwear, leather, hair, and travertine studio stone.
 */
export function getMaterialTextures(type = 'wool-twill', maxAnisotropy = 4) {
  const key = `${type}:${maxAnisotropy}`;
  if (bumpCache.has(key) && albedoDetailCache.has(key)) {
    return {
      map: albedoDetailCache.get(key),
      bumpMap: bumpCache.get(key),
    };
  }

  const size = 256;
  const rand = createPRNG(
    Array.from(type).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
  );
  const { canvas: colCanvas, ctx: colCtx } = makeCanvas(size);
  const { canvas: bumpCanvas, ctx: bumpCtx } = makeCanvas(size);

  colCtx.fillStyle = '#F7F7F7';
  colCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, size, size);

  let repeat = [5, 5];

  if (type === 'wool-twill' || type === 'gabardine-twill') {
    repeat = [8, 8];
    const step = type === 'gabardine-twill' ? 4 : 6;
    for (let y = -size; y < size * 2; y += step) {
      const lum = Math.round(234 + rand() * 16);
      colCtx.strokeStyle = `rgb(${lum},${lum},${lum})`;
      colCtx.lineWidth = type === 'gabardine-twill' ? 1.3 : 2;
      colCtx.beginPath();
      colCtx.moveTo(0, y);
      colCtx.lineTo(size, y + size);
      colCtx.stroke();

      const bLum = Math.round(115 + rand() * 45);
      bumpCtx.strokeStyle = `rgb(${bLum},${bLum},${bLum})`;
      bumpCtx.lineWidth = type === 'gabardine-twill' ? 1.3 : 2;
      bumpCtx.beginPath();
      bumpCtx.moveTo(0, y);
      bumpCtx.lineTo(size, y + size);
      bumpCtx.stroke();
    }
  } else if (type === 'selvedge-denim') {
    repeat = [8, 8];
    for (let y = -size; y < size * 2; y += 5) {
      colCtx.strokeStyle = 'rgba(255,255,255,0.42)';
      colCtx.lineWidth = 2;
      colCtx.beginPath();
      colCtx.moveTo(0, y);
      colCtx.lineTo(size, y + size);
      colCtx.stroke();

      bumpCtx.strokeStyle = 'rgb(162,162,162)';
      bumpCtx.lineWidth = 2;
      bumpCtx.beginPath();
      bumpCtx.moveTo(0, y);
      bumpCtx.lineTo(size, y + size);
      bumpCtx.stroke();
    }
    for (let x = 0; x < size; x += 4) {
      colCtx.fillStyle = rand() > 0.5 ? 'rgba(218,224,232,0.22)' : 'rgba(255,255,255,0.16)';
      colCtx.fillRect(x, 0, 1, size);
    }
  } else if (type === 'ribbed-knit' || type === 'merino-knit') {
    const pitch = type === 'ribbed-knit' ? 10 : 7;
    repeat = [8, 8];
    for (let x = 0; x < size; x += pitch) {
      const grad = bumpCtx.createLinearGradient(x, 0, x + pitch, 0);
      grad.addColorStop(0, '#585858');
      grad.addColorStop(0.5, '#D4D4D4');
      grad.addColorStop(1, '#585858');
      bumpCtx.fillStyle = grad;
      bumpCtx.fillRect(x, 0, pitch, size);

      const cGrad = colCtx.createLinearGradient(x, 0, x + pitch, 0);
      cGrad.addColorStop(0, '#DFDFDF');
      cGrad.addColorStop(0.5, '#FFFFFF');
      cGrad.addColorStop(1, '#E2E2E2');
      colCtx.fillStyle = cGrad;
      colCtx.fillRect(x, 0, pitch, size);
    }
    for (let y = 0; y < size; y += 6) {
      bumpCtx.fillStyle = 'rgba(70,70,70,0.28)';
      bumpCtx.fillRect(0, y, size, 2);
    }
  } else if (type === 'loopback-fleece' || type === 'cotton-jersey') {
    repeat = [6, 6];
    const dots = type === 'loopback-fleece' ? 2200 : 1200;
    for (let i = 0; i < dots; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const shade = Math.round(230 + rand() * 25);
      colCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      colCtx.fillRect(x, y, 2, 2);

      const b = Math.round(105 + rand() * 50);
      bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
      bumpCtx.fillRect(x, y, 2, 2);
    }
  } else if (type === 'silk-satin') {
    repeat = [4, 4];
    for (let y = 0; y < size; y += 3) {
      const v = Math.round(244 + Math.sin(y * 0.25) * 9);
      colCtx.fillStyle = `rgb(${v},${v},${v})`;
      colCtx.fillRect(0, y, size, 2);
      const b = Math.round(126 + Math.sin(y * 0.25) * 14);
      bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
      bumpCtx.fillRect(0, y, size, 2);
    }
  } else if (type === 'leather' || type === 'nubuck') {
    repeat = [4, 4];
    const pebbles = type === 'leather' ? 900 : 1800;
    const rMax = type === 'leather' ? 5 : 2.2;
    for (let i = 0; i < pebbles; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1 + rand() * rMax;
      const shade = Math.round(234 + rand() * 18);
      colCtx.fillStyle = `rgba(${shade},${shade},${shade},0.55)`;
      colCtx.beginPath();
      colCtx.arc(x, y, r, 0, Math.PI * 2);
      colCtx.fill();

      const b = Math.round(115 + rand() * 65);
      bumpCtx.fillStyle = `rgba(${b},${b},${b},0.65)`;
      bumpCtx.beginPath();
      bumpCtx.arc(x, y, r, 0, Math.PI * 2);
      bumpCtx.fill();
    }
  } else if (type === 'travertine' || type === 'limestone') {
    repeat = [2, 2];
    colCtx.fillStyle = '#ECE6DC';
    colCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      const v = Math.round(224 + rand() * 20);
      colCtx.fillStyle = `rgba(${v},${v - 5},${v - 12},0.38)`;
      colCtx.fillRect(0, y, size, 2 + rand() * 4);
      const b = Math.round(112 + rand() * 34);
      bumpCtx.fillStyle = `rgba(${b},${b},${b},0.4)`;
      bumpCtx.fillRect(0, y, size, 2);
    }
  }

  const map = finalizeTexture(colCanvas, { isColor: true, repeat, maxAnisotropy });
  const bumpMap = finalizeTexture(bumpCanvas, { isColor: false, repeat, maxAnisotropy });
  albedoDetailCache.set(key, map);
  bumpCache.set(key, bumpMap);
  return { map, bumpMap };
}

export function getContactShadowTexture() {
  if (contactShadowTexture) return contactShadowTexture;
  const { canvas, ctx, size } = makeCanvas(128);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(20, 18, 16, 0.56)');
  grad.addColorStop(0.55, 'rgba(20, 18, 16, 0.22)');
  grad.addColorStop(1, 'rgba(20, 18, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  contactShadowTexture = tex;
  return tex;
}

const MATERIAL_DEFAULTS = {
  'wool-twill': { roughness: 0.78, metalness: 0.04, sheen: 0.38, bumpScale: 0.008 },
  'gabardine-twill': { roughness: 0.62, metalness: 0.06, sheen: 0.28, bumpScale: 0.006 },
  'selvedge-denim': { roughness: 0.84, metalness: 0.02, sheen: 0.16, bumpScale: 0.011 },
  'silk-satin': { roughness: 0.28, metalness: 0.08, sheen: 0.88, sheenRoughness: 0.24, bumpScale: 0.002 },
  'ribbed-knit': { roughness: 0.85, metalness: 0.02, sheen: 0.45, bumpScale: 0.013 },
  'merino-knit': { roughness: 0.75, metalness: 0.03, sheen: 0.55, bumpScale: 0.009 },
  'loopback-fleece': { roughness: 0.82, metalness: 0.02, sheen: 0.32, bumpScale: 0.009 },
  'cotton-jersey': { roughness: 0.78, metalness: 0.02, sheen: 0.26, bumpScale: 0.005 },
  leather: { roughness: 0.34, metalness: 0.10, sheen: 0.22, bumpScale: 0.005 },
  nubuck: { roughness: 0.82, metalness: 0.03, sheen: 0.45, bumpScale: 0.007 },
};

export function createGarmentMaterial(materialType, hexColor, maxAnisotropy = 4, overrides = {}) {
  const cfg = MATERIAL_DEFAULTS[materialType] || MATERIAL_DEFAULTS['wool-twill'];
  const { map, bumpMap } = getMaterialTextures(materialType, maxAnisotropy);
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor || '#6B6554'),
    map,
    bumpMap,
    bumpScale: cfg.bumpScale,
    roughness: cfg.roughness,
    metalness: cfg.metalness,
    sheen: cfg.sheen,
    sheenRoughness: cfg.sheenRoughness ?? 0.65,
    sheenColor: new THREE.Color(hexColor || '#ffffff').lerp(new THREE.Color('#ffffff'), 0.45),
    side: THREE.DoubleSide,
    ...overrides,
  });
}

/**
 * Applies studio PBR tailoring finish directly onto a MakeHuman `.glb` garment mesh
 * while preserving the GLB's baked luminance seam/pocket/sole `map` and `normalMap`.
 */
export function applyGarmentPbrFinish(mesh, {
  materialType = 'wool-twill',
  hexColor = '#6B6554',
  maxAnisotropy = 4,
  selected = false,
} = {}) {
  if (!mesh || !mesh.material) return;
  const cfg = MATERIAL_DEFAULTS[materialType] || MATERIAL_DEFAULTS['wool-twill'];
  const { bumpMap } = getMaterialTextures(materialType, maxAnisotropy);

  if (!mesh.userData.glbBaseCaptured) {
    mesh.userData.glbBaseCaptured = true;
    mesh.userData.origMap = mesh.material.map || null;
    mesh.userData.origNormalMap = mesh.material.normalMap || null;
    if (mesh.userData.origMap) {
      mesh.userData.origMap.anisotropy = Math.max(1, maxAnisotropy || 1);
    }
  }

  const origMap = mesh.userData.origMap;
  const origNormal = mesh.userData.origNormalMap;

  // Lift very dark charcoal/noir swatches slightly so seam shadows stay visible in ACES Filmic lighting
  const targetColor = new THREE.Color(hexColor || '#6B6554');
  if (targetColor.r + targetColor.g + targetColor.b < 0.06) {
    targetColor.lerp(new THREE.Color('#2E2B28'), 0.35);
  }

  if (!mesh.material.isMeshPhysicalMaterial) {
    const old = mesh.material;
    const phys = new THREE.MeshPhysicalMaterial({
      name: old.name || 'AtelierCloth',
      map: origMap,
      normalMap: origNormal,
      bumpMap,
      bumpScale: cfg.bumpScale,
      roughness: cfg.roughness,
      metalness: cfg.metalness,
      sheen: cfg.sheen,
      sheenRoughness: cfg.sheenRoughness ?? 0.65,
      sheenColor: targetColor.clone().lerp(new THREE.Color('#ffffff'), 0.45),
      color: targetColor,
      side: THREE.DoubleSide,
      envMapIntensity: 0.9,
    });
    if (old.dispose) old.dispose();
    mesh.material = phys;
  } else {
    mesh.material.color.copy(targetColor);
    mesh.material.roughness = cfg.roughness;
    mesh.material.metalness = cfg.metalness;
    mesh.material.sheen = cfg.sheen;
    mesh.material.sheenRoughness = cfg.sheenRoughness ?? 0.65;
    mesh.material.sheenColor.copy(targetColor).lerp(new THREE.Color('#ffffff'), 0.45);
    mesh.material.bumpMap = bumpMap;
    mesh.material.bumpScale = cfg.bumpScale;
  }

  mesh.material.emissive.set(selected ? '#9A7D56' : '#000000');
  mesh.material.emissiveIntensity = selected ? 0.26 : 0;
  mesh.material.needsUpdate = true;
}

/**
 * Applies either natural human studio complexion (`studio_model`, `olive`, `deep`)
 * or museum architectural `couture_bisque` finish onto the rigged MakeHuman body + face anatomy.
 */
export function applyBodySurfaceFinish({
  bodyGroup,
  hairMesh = null,
  finishId = 'studio_model',
  hairColorHex = '#3B281D',
  maxAnisotropy = 4,
} = {}) {
  if (!bodyGroup) return;
  const finish = getFinishPreset(finishId);
  const isBisque = finish.id === 'couture_bisque';
  const { bumpMap: stoneBump } = getMaterialTextures('limestone', maxAnisotropy);

  bodyGroup.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];

    if (child.name === 'Eyebrows' || child.name === 'Eyelashes') {
      child.visible = !isBisque;
    } else if (child.name === 'Eyes' || child.name === 'Teeth' || child.name === 'Tongue') {
      // In bisque mannequin mode, render subtle opaque eyes in bisque plaster so gaze doesn't look glassy/uncanny
      child.visible = true;
    }

    for (const mat of mats) {
      if (!mat.userData.origCaptured) {
        mat.userData.origCaptured = true;
        mat.userData.origColor = mat.color ? mat.color.clone() : new THREE.Color('#ffffff');
        mat.userData.origMap = mat.map || null;
        mat.userData.origNormalMap = mat.normalMap || null;
        mat.userData.origRoughness = mat.roughness ?? 0.55;
        mat.userData.origMetalness = mat.metalness ?? 0.0;
        mat.userData.origTransparent = mat.transparent;
        mat.userData.origOpacity = mat.opacity;
      }

      if (mat.name === 'Skin') {
        if (isBisque) {
          mat.color.set(finish.skinHex);
          mat.map = null;
          mat.bumpMap = stoneBump;
          mat.bumpScale = 0.002;
          mat.roughness = 0.72;
          mat.metalness = 0.03;
          mat.envMapIntensity = 0.75;
        } else {
          mat.color.set(finish.skinHex);
          mat.map = mat.userData.origMap;
          mat.normalMap = mat.userData.origNormalMap;
          mat.bumpMap = null;
          mat.roughness = 0.54;
          mat.metalness = 0.02;
          mat.envMapIntensity = 0.7;
        }
        mat.needsUpdate = true;
      } else if (mat.name === 'Eye' || mat.name === 'Iris' || mat.name === 'Cornea') {
        if (isBisque) {
          mat.color.set('#E2D9CC');
          mat.map = null;
          mat.transparent = false;
          mat.opacity = 1;
          mat.roughness = 0.72;
        } else {
          mat.color.copy(mat.userData.origColor);
          mat.map = mat.userData.origMap;
          mat.transparent = mat.userData.origTransparent;
          mat.opacity = mat.userData.origOpacity;
          mat.roughness = mat.name === 'Cornea' ? 0.08 : 0.25;
        }
        mat.needsUpdate = true;
      }
    }
  });

  if (hairMesh && hairMesh.material) {
    const hMat = hairMesh.material;
    if (!hMat.userData.origCaptured) {
      hMat.userData.origCaptured = true;
      hMat.userData.origMap = hMat.map || null;
    }
    if (isBisque) {
      hMat.color.set('#DDD4C7');
      hMat.roughness = 0.7;
      hMat.metalness = 0.04;
    } else {
      hMat.color.set(hairColorHex || '#3B281D');
      hMat.roughness = 0.46;
      hMat.metalness = 0.06;
    }
    hMat.side = THREE.DoubleSide;
    hMat.needsUpdate = true;
  }
}

export function createHardwareMaterial(hex = '#C5A86E') {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    metalness: 0.88,
    roughness: 0.22,
  });
}

export function createMannequinLimestoneMaterial(maxAnisotropy = 4) {
  const { map, bumpMap } = getMaterialTextures('limestone', maxAnisotropy);
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#F3EFE9'),
    map,
    bumpMap,
    bumpScale: 0.0025,
    roughness: 0.72,
    metalness: 0.04,
  });
}

export function createPlinthMaterial(maxAnisotropy = 4) {
  const { map, bumpMap } = getMaterialTextures('travertine', maxAnisotropy);
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D2C6B5'),
    map,
    bumpMap,
    bumpScale: 0.0045,
    roughness: 0.86,
    metalness: 0.02,
  });
}
