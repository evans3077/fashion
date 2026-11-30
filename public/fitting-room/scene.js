import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedScene } from 'three/addons/utils/SkeletonUtils.js';
import {
  CATALOG_DATA,
  getProductById,
  getLookSlug,
  computeLookBundlePricing,
} from '../catalog.js';
import { formatLookParam } from '../router.js';
import {
  MORPH_LIMITS,
  LIGHTING_PRESETS,
  CAMERA_PRESETS,
  HAIR_STYLES,
  POSE_PRESETS,
  FINISH_PRESETS,
  GARMENT_3D_SPECS,
  normalizeMorph,
  computeMakeHumanMorphWeights,
  getLightingPreset,
  getCameraPreset,
  getHairStyle,
  getPosePreset,
  getFinishPreset,
  getDefaultHairId,
  resolveLookRecipe,
} from './fit-math.js';
import {
  CLOTHING_METADATA,
  resolveActiveWearSet,
  computeBodyHideMask,
  computeGarmentHideMask,
  isGarmentOccludedByOuterTop,
  filterGeometryByZones,
} from './clothing-mask.js';
import {
  captureRestSkeletonPose,
  applyMorphToRig,
  bindSkinnedMeshToMasterSkeleton,
  buildAnimationClipFromJson,
} from './skeleton-rig.js';
import {
  getContactShadowTexture,
  createPlinthMaterial,
  createHardwareMaterial,
  applyGarmentPbrFinish,
  applyBodySurfaceFinish,
} from './materials.js';
import { buildBoneMountedAccessory } from './accessories.js';

const MODEL_BASE = '/assets/models/';
const PLINTH_TOP_Y = 0.04;

// Pre-allocated scratch math helpers (zero GC inside frame loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

// Shared asset promise caches across route visits
const gltfLoader = new GLTFLoader();
const glbPromiseCache = new Map();
const jsonPromiseCache = new Map();

function loadGlbCached(file) {
  if (!glbPromiseCache.has(file)) {
    glbPromiseCache.set(
      file,
      new Promise((resolve, reject) => {
        gltfLoader.load(`${MODEL_BASE}${file}`, resolve, undefined, reject);
      })
    );
  }
  return glbPromiseCache.get(file);
}

function loadJsonCached(file) {
  if (!jsonPromiseCache.has(file)) {
    jsonPromiseCache.set(
      file,
      fetch(`${MODEL_BASE}${file}`).then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${file}`);
        return res.json();
      })
    );
  }
  return jsonPromiseCache.get(file);
}

function clonePreparedMeshGroup(gltf) {
  const cloned = cloneSkinnedScene(gltf.scene);
  cloned.traverse((obj) => {
    if (obj.isMesh) {
      if (obj.geometry) {
        obj.geometry = obj.geometry.clone();
      }
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => (m ? m.clone() : m));
      } else if (obj.material) {
        obj.material = obj.material.clone();
      }
    }
  });
  return cloned;
}

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function bridge() {
  return window.__atelierBridge || null;
}

function formatMoney(v) {
  const b = bridge();
  return b && b.moneyFmt ? b.moneyFmt.format(v) : `$${Number(v).toFixed(2)}`;
}

let activeController = null;

export function disposeFittingRoom() {
  if (activeController) {
    activeController.dispose();
    activeController = null;
  }
}

export function mountFittingRoomStage({ host, gender = 'women', lookIdx = 0, productId = null }) {
  disposeFittingRoom();
  if (!host) return null;

  const edition = gender === 'men' ? 'men' : 'women';
  const looks = edition === 'men' ? CATALOG_DATA.looks : CATALOG_DATA.womenLooks;
  let currentLookIdx = Number.isInteger(lookIdx) ? Math.max(0, Math.min(looks.length - 1, lookIdx)) : 0;
  let currentFocusProductId = productId || null;
  let currentLightingId = 'studio';
  let currentCameraId = 'full';
  let currentPoseId = 'idle_breathe';
  let currentHairId = getDefaultHairId(edition);
  let currentFinishId = 'studio_model';
  let currentMorph = normalizeMorph({}, edition);
  let dockTab = 'layers';
  let dockCollapsed = false;
  let autoRotateOn = false;
  let selectedLayerRank = null;
  let hoveredProductId = null;

  const layerVisibility = new Map();
  const layerSwatches = new Map();

  let recipe = resolveLookRecipe(edition, currentLookIdx, currentFocusProductId);
  recipe.entries.forEach((e) => {
    layerVisibility.set(e.spec.layerRank, true);
    layerSwatches.set(e.product.id, 0);
  });
  if (currentFocusProductId) {
    const fSpec = GARMENT_3D_SPECS[currentFocusProductId];
    if (fSpec) selectedLayerRank = fSpec.layerRank;
  }

  // ---- Build Accessible DOM Skeleton ----
  host.textContent = '';

  const topControlsBar = document.createElement('div');
  topControlsBar.className = 'fr-top-bars';

  const lookStrip = document.createElement('div');
  lookStrip.className = 'fr-look-strip';
  lookStrip.setAttribute('role', 'navigation');
  lookStrip.setAttribute('aria-label', 'Select runway look for 3D fitting');
  looks.forEach((lk, idx) => {
    const a = document.createElement('a');
    a.href = `/fitting-room?gender=${edition}&look=${formatLookParam(idx)}`;
    a.dataset.spaLink = '';
    a.className = `fr-look-chip${idx === currentLookIdx ? ' is-active' : ''}`;
    a.textContent = `0${idx + 1} · ${lk.name}`;
    lookStrip.appendChild(a);
  });
  topControlsBar.appendChild(lookStrip);

  const accessoryIds = edition === 'women' ? ['w-taupe-tote'] : ['utility-twill-cap', 'ribbed-knit-marvin'];
  const accRow = document.createElement('div');
  accRow.className = 'fr-acc-strip';
  const accLbl = document.createElement('span');
  accLbl.className = 'fr-acc-label';
  accLbl.textContent = '05 · Finishing Piece:';
  accRow.appendChild(accLbl);
  accessoryIds.forEach((aid) => {
    const aProd = getProductById(aid);
    if (!aProd) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `fr-acc-btn${currentFocusProductId === aid ? ' is-active' : ''}`;
    btn.textContent = aProd.name;
    btn.addEventListener('click', () => {
      currentFocusProductId = currentFocusProductId === aid ? null : aid;
      accRow.querySelectorAll('.fr-acc-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn && currentFocusProductId === aid);
      });
      rebuildOutfit();
      syncAllUI();
    });
    accRow.appendChild(btn);
  });
  topControlsBar.appendChild(accRow);
  host.appendChild(topControlsBar);

  // 2. 3D Stage Viewport
  const viewport = document.createElement('div');
  viewport.id = 'fr-viewport';
  viewport.className = 'fr-viewport';
  viewport.setAttribute('data-fr-gender', edition);
  viewport.setAttribute('data-fr-look', String(currentLookIdx + 1));
  viewport.setAttribute('data-fr-lighting', currentLightingId);
  viewport.setAttribute('data-fr-camera', currentCameraId);
  viewport.setAttribute('data-fr-pose', currentPoseId);
  viewport.setAttribute('data-fr-finish', currentFinishId);

  const canvasMount = document.createElement('div');
  canvasMount.id = 'fr-canvas-mount';
  canvasMount.className = 'fr-canvas-mount';
  canvasMount.setAttribute('data-testid', 'fitting-room-canvas');
  viewport.appendChild(canvasMount);

  const topBadge = document.createElement('div');
  topBadge.className = 'fr-hud-badge';
  topBadge.id = 'fr-hud-badge';
  viewport.appendChild(topBadge);

  const loadingOverlay = document.createElement('div');
  loadingOverlay.className = 'fr-loading-overlay';
  loadingOverlay.setAttribute('role', 'status');
  loadingOverlay.setAttribute('aria-live', 'polite');
  loadingOverlay.innerHTML = `
    <div class="fr-loading-card">
      <span class="fr-loading-kicker">Atelier 3D Fitting</span>
      <strong class="fr-loading-label">Loading rigged figure &amp; tailoring…</strong>
      <div class="fr-loading-track"><div class="fr-loading-fill" style="width: 12%"></div></div>
    </div>
  `;
  viewport.appendChild(loadingOverlay);

  const srStatus = document.createElement('div');
  srStatus.className = 'rw__sr';
  srStatus.setAttribute('aria-live', 'polite');
  viewport.appendChild(srStatus);

  // Collapsible Bottom Dock
  const dockWrap = document.createElement('div');
  dockWrap.className = 'fr-dock-wrap';

  const dockToggle = document.createElement('button');
  dockToggle.type = 'button';
  dockToggle.className = 'fr-dock-toggle';
  dockToggle.setAttribute('aria-expanded', 'true');
  dockToggle.textContent = '▾ Hide Controls';
  dockWrap.appendChild(dockToggle);

  const dock = document.createElement('div');
  dock.className = 'fr-dock';
  dock.id = 'fr-dock';

  const dockHead = document.createElement('div');
  dockHead.className = 'fr-dock-head';

  const tabGroup = document.createElement('div');
  tabGroup.className = 'fr-dock-tabs';
  tabGroup.setAttribute('role', 'tablist');
  [
    { id: 'layers', label: '01–05 Layers' },
    { id: 'morph', label: 'Body Morph' },
    { id: 'studio', label: 'Pose & Studio' },
  ].forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.role = 'tab';
    b.className = `fr-dock-tab${t.id === dockTab ? ' is-active' : ''}`;
    b.dataset.frTab = t.id;
    b.setAttribute('aria-selected', t.id === dockTab ? 'true' : 'false');
    b.textContent = t.label;
    b.addEventListener('click', () => {
      dockTab = t.id;
      syncDockTabs();
    });
    tabGroup.appendChild(b);
  });
  dockHead.appendChild(tabGroup);

  const quickActions = document.createElement('div');
  quickActions.className = 'fr-dock-quick-actions';

  const captureBtn = document.createElement('button');
  captureBtn.type = 'button';
  captureBtn.id = 'fr-capture-btn';
  captureBtn.className = 'fr-action-btn';
  captureBtn.textContent = 'Capture PNG';
  quickActions.appendChild(captureBtn);

  const saveLookBtn = document.createElement('button');
  saveLookBtn.type = 'button';
  saveLookBtn.id = 'fr-save-look-btn';
  saveLookBtn.className = 'fr-action-btn';
  quickActions.appendChild(saveLookBtn);

  const addLookBtn = document.createElement('button');
  addLookBtn.type = 'button';
  addLookBtn.id = 'fr-add-look-btn';
  addLookBtn.className = 'fr-action-btn is-primary';
  quickActions.appendChild(addLookBtn);

  dockHead.appendChild(quickActions);
  dock.appendChild(dockHead);

  const dockBody = document.createElement('div');
  dockBody.className = 'fr-dock-body';
  dock.appendChild(dockBody);

  dockWrap.appendChild(dock);
  viewport.appendChild(dockWrap);
  host.appendChild(viewport);

  const fallbackBox = document.createElement('div');
  fallbackBox.className = 'fr-webgl-fallback';
  fallbackBox.hidden = true;
  viewport.appendChild(fallbackBox);

  const snapStrip = document.createElement('div');
  snapStrip.className = 'fr-snapshot-strip';
  snapStrip.hidden = true;
  host.appendChild(snapStrip);

  const cardsSection = document.createElement('div');
  cardsSection.className = 'fr-below-cards';
  host.appendChild(cardsSection);

  // ---- Initialize Three.js WebGL Studio ----
  const isSoftwareGl = detectSoftwareWebGL();
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let pmremEnvTex = null;

  let keyLight = null;
  let hemiLight = null;
  let rimLight = null;
  let studioFloor = null;
  let studioFloorMat = null;
  let plinthGroup = null;

  // Rigged Avatar & Wardrobe State
  const characterRoot = new THREE.Group();
  characterRoot.name = 'AtelierCharacterRoot';
  let bodyGroup = null;
  let bodyBaseMesh = null;
  let bodySkinnedMeshes = [];
  let masterSkeleton = null;
  let restPoseMap = null;
  let jointsData = null;
  let animIndexJson = null;
  let mixer = null;
  let activeAction = null;
  const clipCache = new Map();

  let hairWrapper = null;
  let hairSkinnedMesh = null;

  // Active wardrobe instances
  const glbGarmentInstances = new Map(); // key -> { wrapper, mesh, clothingId, layer, productId, layerRank, spec }
  const accessoryControllers = new Map(); // productId -> controller
  const interactiveObjects = []; // small list of meshes for fast raycasting

  let frameId = 0;
  let loopRunning = false;
  let renderBusy = false;
  let renderDirty = false;
  let cameraTransitionActive = false;
  let lastFrameTime = performance.now();
  let isDisposed = false;
  let outfitBuildNonce = 0;

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, canvasMount.clientWidth || 960);
    const initH = Math.max(320, canvasMount.clientHeight || 600);
    renderer.setSize(initW, initH, false);
    renderer.domElement.className = 'fr-webgl-canvas';
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D Atelier Fitting Room Viewport');
    canvasMount.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    const initialPreset = getLightingPreset(currentLightingId);
    scene.background = new THREE.Color(initialPreset.bgHex);
    scene.fog = new THREE.FogExp2(initialPreset.fogHex, 0.055);

    const pmremGen = new THREE.PMREMGenerator(renderer);
    pmremEnvTex = pmremGen.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = pmremEnvTex;
    pmremGen.dispose();

    camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 45);
    const cam0 = getCameraPreset('full');
    camera.position.set(...cam0.position);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 0.9;
    controls.maxDistance = 6.2;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI * 0.505;
    controls.target.set(...cam0.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.autoRotate = false;
    controls.update();

    // 3-Point Studio Lighting Rig
    keyLight = new THREE.DirectionalLight(initialPreset.keyColor, initialPreset.keyIntensity);
    keyLight.position.set(2.4, 3.6, 2.9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -1.6;
    keyLight.shadow.camera.right = 1.6;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    hemiLight = new THREE.HemisphereLight(
      initialPreset.hemiSky,
      initialPreset.hemiGround,
      initialPreset.hemiIntensity
    );
    hemiLight.position.set(0, 6, 0);
    scene.add(hemiLight);

    rimLight = new THREE.DirectionalLight(initialPreset.rimColor, initialPreset.rimIntensity);
    rimLight.position.set(-2.3, 2.5, -2.5);
    scene.add(rimLight);

    // Subtle Cyclorama Floor + Travertine Plinth Pedestal
    const floorGeo = new THREE.CircleGeometry(14, 48);
    floorGeo.rotateX(-Math.PI / 2);
    studioFloorMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialPreset.bgHex),
      roughness: 0.92,
      metalness: 0.02,
    });
    studioFloor = new THREE.Mesh(floorGeo, studioFloorMat);
    studioFloor.position.y = 0;
    studioFloor.receiveShadow = !isSoftwareGl;
    scene.add(studioFloor);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    plinthGroup = new THREE.Group();
    const plinthMat = createPlinthMaterial(maxAnisotropy);
    const plinthMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.66, PLINTH_TOP_Y, 48),
      plinthMat
    );
    plinthMesh.position.y = PLINTH_TOP_Y / 2;
    plinthMesh.receiveShadow = !isSoftwareGl;
    plinthMesh.castShadow = !isSoftwareGl;
    plinthGroup.add(plinthMesh);

    const brassTrimMat = createHardwareMaterial('#B5945B');
    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.618, 0.005, 8, 64), brassTrimMat);
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = PLINTH_TOP_Y;
    plinthGroup.add(trimRing);

    const contactDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 32),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.y = PLINTH_TOP_Y + 0.002;
    plinthGroup.add(contactDisc);
    scene.add(plinthGroup);

    scene.add(characterRoot);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      srStatus.textContent = '3D viewport paused cleanly.';
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      requestRender();
    });

    viewport.setAttribute('data-fr-ready', 'loading');
  } catch (err) {
    loadingOverlay.hidden = true;
    fallbackBox.hidden = false;
    const look = looks[currentLookIdx];
    fallbackBox.innerHTML = `
      <img src="${look ? look.image : ''}" alt="${look ? look.name : 'Atelier Look'}" referrerpolicy="no-referrer">
      <div class="fr-fallback-copy">
        <strong>Interactive WebGL Fallback View</strong>
        <p>Live 3D rendering is unavailable (${err?.message || 'WebGL disabled'}). Full layer specs remain interactive below.</p>
      </div>
    `;
    viewport.setAttribute('data-fr-ready', 'fallback');
  }

  // ---- Paced Rendering Engine (Software-WebGL Safe) ----
  function afterDraw(cb) {
    if (!renderer) {
      cb();
      return;
    }
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (isDisposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function stepAnimation(dt) {
    if (mixer && currentPoseId !== 'rest') {
      mixer.update(dt);
    }
    if (autoRotateOn && characterRoot) {
      characterRoot.rotation.y += dt * 0.45;
    }
    if (cameraTransitionActive && controls && camera) {
      const lambda = 7.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, dt);

      if (
        camera.position.distanceTo(_camGoalPos) < 0.008 &&
        controls.target.distanceTo(_camGoalTarget) < 0.005
      ) {
        camera.position.copy(_camGoalPos);
        controls.target.copy(_camGoalTarget);
        cameraTransitionActive = false;
      } else {
        renderDirty = true;
      }
    }
    if (controls) controls.update();
  }

  function shouldRunContinuousLoop() {
    return (currentPoseId !== 'rest' && Boolean(activeAction)) || autoRotateOn || cameraTransitionActive;
  }

  function tickContinuous() {
    if (isDisposed || !renderer || !scene || !camera) {
      loopRunning = false;
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    stepAnimation(dt);
    renderer.render(scene, camera);

    if (!shouldRunContinuousLoop()) {
      loopRunning = false;
      return;
    }
    if (isSoftwareGl) {
      afterDraw(tickContinuous);
    } else {
      frameId = requestAnimationFrame(tickContinuous);
    }
  }

  function ensureLoopOrRender() {
    if (isDisposed || !renderer || !scene || !camera) return;
    if (shouldRunContinuousLoop()) {
      if (!loopRunning) {
        loopRunning = true;
        lastFrameTime = performance.now();
        frameId = requestAnimationFrame(tickContinuous);
      }
    } else {
      requestRender();
    }
  }

  function requestRender() {
    if (isDisposed || !renderer || !scene || !camera) return;
    if (loopRunning) return; // Continuous loop will render next tick
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    frameId = requestAnimationFrame(() => {
      if (isDisposed) return;
      renderDirty = false;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      stepAnimation(dt);
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        if (isDisposed) return;
        if (renderDirty || cameraTransitionActive) requestRender();
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  }

  if (controls) {
    controls.addEventListener('start', () => {
      cameraTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      if (!loopRunning) requestRender();
    });
  }

  // ---- Avatar, Wardrobe, Hair, Pose & Masking Orchestration ----
  function setLoadProgress(pct, label) {
    if (loadingOverlay.hidden) return;
    const fill = loadingOverlay.querySelector('.fr-loading-fill');
    const txt = loadingOverlay.querySelector('.fr-loading-label');
    if (fill) fill.style.width = `${Math.min(100, Math.max(5, Math.round(pct)))}%`;
    if (txt && label) txt.textContent = label;
  }

  function getAttachedSkinnedMeshes() {
    const meshes = [];
    for (const item of glbGarmentInstances.values()) {
      if (item.mesh) meshes.push(item.mesh);
    }
    if (hairSkinnedMesh) meshes.push(hairSkinnedMesh);
    return meshes;
  }

  function syncRigMorph() {
    if (!bodyGroup || !masterSkeleton || !restPoseMap || !jointsData) return;
    const weights = computeMakeHumanMorphWeights(currentMorph, edition);
    applyMorphToRig({
      rootGroup: characterRoot,
      bodyGroup,
      bodySkinnedMeshes,
      attachedMeshes: getAttachedSkinnedMeshes(),
      masterSkeleton,
      restPoseMap,
      jointsData,
      morphWeights: weights,
      plinthTopY: PLINTH_TOP_Y,
    });
    // Note: if rest pose height changes morph pelvis position, rebuild pose tracks cleanly if in walk
    if (activeAction && clipCache.has(currentPoseId) && currentPoseId !== 'rest') {
      // keep clip running smoothly; root rest delta updates live next rebuild
    }
  }

  function syncZoneMasks() {
    const activeWear = resolveActiveWearSet({
      gender: edition,
      entries: recipe.entries,
      visibleRankMap: layerVisibility,
      includeUnderwear: true,
    });

    if (bodyBaseMesh && bodyBaseMesh.geometry) {
      const bodyMask = computeBodyHideMask(activeWear);
      filterGeometryByZones(bodyBaseMesh.geometry, bodyMask);
    }

    for (const [key, inst] of glbGarmentInstances.entries()) {
      const activeEntry = activeWear.find((a) => a.key === key);
      if (!activeEntry || isGarmentOccludedByOuterTop(inst.clothingId, activeWear)) {
        inst.wrapper.visible = false;
        continue;
      }
      const hideMask = computeGarmentHideMask(inst.layer, activeWear);
      const res = filterGeometryByZones(inst.mesh.geometry, hideMask);
      inst.wrapper.visible = res.hasTriangles;
    }

    // Check if visible headwear (cap/beanie) is active so voluminous hair styles tuck gently
    const wearingHat = recipe.entries.some(
      (e) =>
        (e.spec.accessoryType === 'cap' || e.spec.accessoryType === 'beanie') &&
        layerVisibility.get(e.spec.layerRank) !== false
    );
    if (hairWrapper) {
      hairWrapper.visible = !wearingHat || currentHairId === 'short02' || currentHairId === 'short04';
    }
  }

  function applySurfaceFinishes() {
    const maxAnisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    const hStyle = getHairStyle(currentHairId, edition);
    applyBodySurfaceFinish({
      bodyGroup,
      hairMesh: hairSkinnedMesh,
      finishId: currentFinishId,
      hairColorHex: hStyle.defaultColor,
      maxAnisotropy,
    });

    for (const inst of glbGarmentInstances.values()) {
      if (inst.isUnderwear) {
        applyGarmentPbrFinish(inst.mesh, {
          materialType: 'cotton-jersey',
          hexColor: edition === 'men' ? '#2B2B30' : '#2E2832',
          maxAnisotropy,
          selected: false,
        });
      } else if (inst.spec && inst.productId) {
        const swIdx = layerSwatches.get(inst.productId) || 0;
        const prod = getProductById(inst.productId);
        const sw = prod && Array.isArray(prod.swatches) ? prod.swatches[swIdx] : null;
        const hex = (sw && sw.hex) || inst.spec.baseColor;
        const isSel = selectedLayerRank === inst.layerRank || hoveredProductId === inst.productId;
        applyGarmentPbrFinish(inst.mesh, {
          materialType: inst.spec.materialType,
          hexColor: hex,
          maxAnisotropy,
          selected: isSel,
        });
      }
    }
  }

  async function applyPose(poseId) {
    const preset = getPosePreset(poseId);
    currentPoseId = preset.id;
    viewport.setAttribute('data-fr-pose', currentPoseId);
    if (!mixer || !bodyGroup || !restPoseMap) return;

    if (preset.id === 'rest' || !preset.file) {
      if (activeAction) {
        activeAction.stop();
        activeAction = null;
      }
      for (const bone of masterSkeleton.bones) {
        const rp = restPoseMap.get(bone.name);
        if (rp) {
          bone.position.copy(rp.morphedLocalPosition || rp.localPosition);
          bone.quaternion.copy(rp.localQuaternion);
        }
      }
      ensureLoopOrRender();
      return;
    }

    let clip = clipCache.get(preset.id);
    if (!clip) {
      const clipJson = await loadJsonCached(preset.file);
      if (isDisposed) return;
      // Subsample slow idle loops every 3 frames (20fps keyframes interpolated cleanly); keep walk at full 60fps
      const step = preset.id === 'walk' ? 1 : 3;
      clip = buildAnimationClipFromJson(clipJson, animIndexJson?.boneMap, restPoseMap, step);
      if (clip) clipCache.set(preset.id, clip);
    }

    if (!clip) return;
    const nextAction = mixer.clipAction(clip);
    nextAction.setEffectiveTimeScale(preset.speed || 1);
    nextAction.reset();
    if (activeAction && activeAction !== nextAction) {
      activeAction.crossFadeTo(nextAction, 0.35, true);
    }
    nextAction.play();
    activeAction = nextAction;
    mixer.update(0.02);
    ensureLoopOrRender();
  }

  async function applyHair(hairId) {
    const style = getHairStyle(hairId, edition);
    currentHairId = style.id;
    if (!bodyGroup || !masterSkeleton) return;

    try {
      const gltf = await loadGlbCached(style.file);
      if (isDisposed) return;

      if (hairWrapper) {
        if (hairWrapper.parent) hairWrapper.parent.remove(hairWrapper);
        hairWrapper.traverse((o) => {
          if (o.isMesh && o.geometry) o.geometry.dispose();
          if (o.isMesh && o.material) o.material.dispose();
        });
        hairWrapper = null;
        hairSkinnedMesh = null;
      }

      const clonedHair = clonePreparedMeshGroup(gltf);
      let foundMesh = null;
      clonedHair.traverse((o) => {
        if (o.isSkinnedMesh) {
          foundMesh = o;
          o.castShadow = !isSoftwareGl;
          o.receiveShadow = !isSoftwareGl;
          bindSkinnedMeshToMasterSkeleton(o, masterSkeleton);
        }
      });

      hairWrapper = clonedHair;
      hairSkinnedMesh = foundMesh;
      bodyGroup.add(hairWrapper);

      syncRigMorph();
      syncZoneMasks();
      applySurfaceFinishes();
      ensureLoopOrRender();
    } catch {
      // Hair optional fallback
    }
  }

  function clearOutfitInstances() {
    for (const inst of glbGarmentInstances.values()) {
      if (inst.wrapper && inst.wrapper.parent) inst.wrapper.parent.remove(inst.wrapper);
      if (inst.mesh) {
        if (inst.mesh.geometry) inst.mesh.geometry.dispose();
        if (inst.mesh.material) inst.mesh.material.dispose();
      }
    }
    glbGarmentInstances.clear();

    for (const acc of accessoryControllers.values()) {
      acc.dispose();
    }
    accessoryControllers.clear();
    interactiveObjects.length = 0;
  }

  async function rebuildOutfit() {
    recipe = resolveLookRecipe(edition, currentLookIdx, currentFocusProductId);
    if (!scene || !renderer || !bodyGroup || !masterSkeleton) return;

    const myNonce = ++outfitBuildNonce;
    clearOutfitInstances();

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // Determine all glb garments needed (underwear + outfit items)
    const activeEntriesAll = resolveActiveWearSet({
      gender: edition,
      entries: recipe.entries,
      visibleRankMap: null,
      includeUnderwear: true,
    });

    // Fetch required garment GLBs in parallel
    const glbResults = await Promise.all(
      activeEntriesAll.map(async (item) => {
        const meta = CLOTHING_METADATA[item.clothingId];
        if (!meta) return null;
        const gltf = await loadGlbCached(meta.file);
        return { item, meta, gltf };
      })
    );

    if (isDisposed || myNonce !== outfitBuildNonce) return;

    for (const res of glbResults) {
      if (!res) continue;
      const { item, meta, gltf } = res;
      const wrapper = clonePreparedMeshGroup(gltf);
      let mesh = null;
      wrapper.traverse((o) => {
        if (o.isSkinnedMesh) {
          mesh = o;
          o.castShadow = !isSoftwareGl;
          o.receiveShadow = !isSoftwareGl;
          bindSkinnedMeshToMasterSkeleton(o, masterSkeleton);
          if (!item.isUnderwear && item.product) {
            o.userData.productId = item.product.id;
            o.userData.layerRank = item.spec.layerRank;
            interactiveObjects.push(o);
          }
        }
      });

      if (mesh) {
        bodyGroup.add(wrapper);
        glbGarmentInstances.set(item.key, {
          wrapper,
          mesh,
          clothingId: item.clothingId,
          layer: meta.layer,
          isUnderwear: item.isUnderwear,
          productId: item.product ? item.product.id : null,
          layerRank: item.spec ? item.spec.layerRank : 0,
          spec: item.spec || null,
        });
      }
    }

    // Mount any Layer 05 bone-attached accessories (Leather Tote, Utility Cap, Knit Beanie)
    for (const entry of recipe.entries) {
      if (!entry.spec || !entry.spec.accessoryType) continue;
      const pid = entry.product.id;
      const rank = entry.spec.layerRank;
      if (!layerVisibility.has(rank)) layerVisibility.set(rank, true);
      if (!layerSwatches.has(pid)) layerSwatches.set(pid, 0);

      const swIdx = layerSwatches.get(pid) || 0;
      const sw = Array.isArray(entry.product.swatches) ? entry.product.swatches[swIdx] : null;
      const accCtrl = buildBoneMountedAccessory({
        product: entry.product,
        spec: entry.spec,
        swatch: sw,
        skeleton: masterSkeleton,
        restPoseMap,
        maxAnisotropy,
        shadowsEnabled: !isSoftwareGl,
      });
      accCtrl.group.visible = layerVisibility.get(rank) !== false;
      accCtrl.setHighlight(selectedLayerRank === rank || hoveredProductId === pid);
      accessoryControllers.set(pid, accCtrl);
      interactiveObjects.push(accCtrl.group);
    }

    // Also include look entries' swatch/visibility initialization
    recipe.entries.forEach((entry) => {
      if (!layerVisibility.has(entry.spec.layerRank)) {
        layerVisibility.set(entry.spec.layerRank, true);
      }
      if (!layerSwatches.has(entry.product.id)) {
        layerSwatches.set(entry.product.id, 0);
      }
    });

    syncRigMorph();
    syncZoneMasks();
    applySurfaceFinishes();
    if (mixer && currentPoseId !== 'rest') mixer.update(0.01);
    ensureLoopOrRender();
  }

  async function initAtelierRigAndOutfit() {
    if (!scene || !renderer) return;
    try {
      setLoadProgress(15, 'Loading sculpted humanoid rig…');
      const [bodyGltf, loadedJoints, loadedAnimIdx] = await Promise.all([
        loadGlbCached('base_body.glb'),
        loadJsonCached('base_body.joints.json'),
        loadJsonCached('animations/index.json'),
      ]);
      if (isDisposed) return;

      jointsData = loadedJoints;
      animIndexJson = loadedAnimIdx;
      setLoadProgress(50, 'Calibrating skeleton & hair…');

      bodyGroup = clonePreparedMeshGroup(bodyGltf);
      bodySkinnedMeshes = [];
      bodyGroup.traverse((o) => {
        if (o.isSkinnedMesh) {
          bodySkinnedMeshes.push(o);
          o.castShadow = !isSoftwareGl;
          o.receiveShadow = !isSoftwareGl;
          o.frustumCulled = false;
          if (o.name === 'base') bodyBaseMesh = o;
          if (!masterSkeleton && o.skeleton) masterSkeleton = o.skeleton;
        }
      });

      characterRoot.add(bodyGroup);
      if (masterSkeleton) {
        restPoseMap = captureRestSkeletonPose(bodyGroup, masterSkeleton);
      }
      mixer = new THREE.AnimationMixer(bodyGroup);

      // Re-apply initial height/morph immediately before clothes mount
      syncRigMorph();

      setLoadProgress(72, 'Draping tailored garments…');
      await Promise.all([
        applyHair(currentHairId),
        rebuildOutfit(),
        applyPose(currentPoseId),
      ]);
      if (isDisposed) return;

      setLoadProgress(100, 'Studio ready');
      loadingOverlay.hidden = true;
      viewport.setAttribute('data-fr-ready', 'true');

      if (!isSoftwareGl && typeof renderer.compile === 'function') {
        renderer.compile(scene, camera);
      }
      renderer.render(scene, camera);
      ensureLoopOrRender();
    } catch (err) {
      loadingOverlay.hidden = true;
      fallbackBox.hidden = false;
      const look = looks[currentLookIdx];
      fallbackBox.innerHTML = `
        <img src="${look ? look.image : ''}" alt="${look ? look.name : 'Atelier Look'}" referrerpolicy="no-referrer">
        <div class="fr-fallback-copy">
          <strong>3D Asset Load Notice</strong>
          <p>Unable to initialize rigged 3D wardrobe (${err?.message || 'load error'}). Layer details remain interactive below.</p>
        </div>
      `;
      viewport.setAttribute('data-fr-ready', 'error');
    }
  }

  // ---- Presets & Morph Handlers ----
  function applyLightingPreset(id) {
    const preset = getLightingPreset(id);
    currentLightingId = preset.id;
    viewport.setAttribute('data-fr-lighting', preset.id);
    viewport.classList.toggle('is-noir', preset.id === 'noir');
    if (scene && renderer) {
      scene.background.set(preset.bgHex);
      if (scene.fog) scene.fog.color.set(preset.fogHex);
      if (studioFloorMat) {
        studioFloorMat.color.set(preset.bgHex);
        studioFloorMat.needsUpdate = true;
      }
      if (keyLight) {
        keyLight.color.set(preset.keyColor);
        keyLight.intensity = preset.keyIntensity;
      }
      if (hemiLight) {
        hemiLight.color.set(preset.hemiSky);
        hemiLight.groundColor.set(preset.hemiGround);
        hemiLight.intensity = preset.hemiIntensity;
      }
      if (rimLight) {
        rimLight.color.set(preset.rimColor);
        rimLight.intensity = preset.rimIntensity;
      }
      renderer.toneMappingExposure = preset.exposure;
      if (!loopRunning) requestRender();
    }
  }

  function applyCameraPreset(id) {
    const preset = getCameraPreset(id);
    currentCameraId = preset.id;
    viewport.setAttribute('data-fr-camera', preset.id);
    if (camera && controls) {
      _camGoalPos.set(...preset.position);
      _camGoalTarget.set(...preset.target);
      if (isSoftwareGl) {
        camera.position.copy(_camGoalPos);
        controls.target.copy(_camGoalTarget);
        controls.update();
        if (!loopRunning) requestRender();
      } else {
        cameraTransitionActive = true;
        ensureLoopOrRender();
      }
    }
  }

  function applyMorphUpdate(nextPartial) {
    currentMorph = normalizeMorph({ ...currentMorph, ...nextPartial }, edition);
    syncRigMorph();
    if (!loopRunning) requestRender();
  }

  // ---- HUD & Bottom Dock Sync ----
  function syncDockTabs() {
    tabGroup.querySelectorAll('.fr-dock-tab').forEach((btn) => {
      const on = btn.dataset.frTab === dockTab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderDockBody();
  }

  function syncHudBadge() {
    const activeEntry =
      selectedLayerRank != null
        ? recipe.entries.find((e) => e.spec.layerRank === selectedLayerRank)
        : null;

    if (activeEntry) {
      viewport.setAttribute('data-fr-selected', activeEntry.product.id);
      const swIdx = layerSwatches.get(activeEntry.product.id) || 0;
      const sw = Array.isArray(activeEntry.product.swatches) ? activeEntry.product.swatches[swIdx] : null;
      topBadge.innerHTML = `
        <div class="fr-badge-kicker">Layer 0${activeEntry.spec.layerRank} Selected</div>
        <div class="fr-badge-title"></div>
        <div class="fr-badge-sub"></div>
        <div class="fr-badge-actions">
          <button type="button" class="fr-badge-btn is-add" data-fr-badge-add>Add ${formatMoney(activeEntry.product.price)}</button>
          <a href="/products/${encodeURIComponent(activeEntry.product.id)}" data-spa-link class="fr-badge-btn">Full Details</a>
          <button type="button" class="fr-badge-clear" aria-label="Clear garment selection" data-fr-badge-clear>×</button>
        </div>
      `;
      topBadge.querySelector('.fr-badge-title').textContent = activeEntry.product.name;
      topBadge.querySelector('.fr-badge-sub').textContent = sw
        ? `${sw.name} · ${activeEntry.product.fabric || activeEntry.product.type}`
        : activeEntry.product.type;

      topBadge.querySelector('[data-fr-badge-add]').addEventListener('click', () => {
        const b = bridge();
        if (!b) return;
        const v = b.getDefaultVariant(activeEntry.product);
        if (!v) return;
        b.addToBag([{ id: v.id, quantity: 1, color: sw ? sw.name : '' }]);
      });
      topBadge.querySelector('[data-fr-badge-clear]').addEventListener('click', () => {
        selectedLayerRank = null;
        for (const acc of accessoryControllers.values()) acc.setHighlight(false);
        applySurfaceFinishes();
        if (!loopRunning) requestRender();
        syncHudBadge();
      });
    } else {
      viewport.removeAttribute('data-fr-selected');
      const lk = recipe.look;
      topBadge.innerHTML = `
        <div class="fr-badge-kicker">${edition === 'women' ? 'Women’s Tailoring' : 'Men’s Archive'} · Look 0${currentLookIdx + 1}</div>
        <div class="fr-badge-title"></div>
        <div class="fr-badge-sub">Drag to rotate 360° · Click any garment to inspect</div>
      `;
      topBadge.querySelector('.fr-badge-title').textContent = lk ? lk.name : 'Atelier Fitting';
    }
  }

  function renderDockBody() {
    dockBody.textContent = '';

    if (dockTab === 'layers') {
      const list = document.createElement('div');
      list.className = 'fr-layers-dock-row';
      recipe.entries.forEach((entry) => {
        const pid = entry.product.id;
        const rank = entry.spec.layerRank;
        const vis = layerVisibility.get(rank) !== false;
        const swIdx = layerSwatches.get(pid) || 0;
        const swatches = Array.isArray(entry.product.swatches) ? entry.product.swatches : [];

        const pill = document.createElement('div');
        pill.className = `fr-dock-layer-card${vis ? '' : ' is-off'}${selectedLayerRank === rank ? ' is-selected' : ''}`;

        const visBtn = document.createElement('button');
        visBtn.type = 'button';
        visBtn.className = 'fr-layer-vis-btn';
        visBtn.setAttribute('aria-pressed', vis ? 'true' : 'false');
        visBtn.setAttribute('aria-label', `${vis ? 'Hide' : 'Show'} ${entry.product.name}`);
        visBtn.textContent = vis ? `0${rank} On` : `0${rank} Off`;
        visBtn.addEventListener('click', () => {
          const next = !(layerVisibility.get(rank) !== false);
          layerVisibility.set(rank, next);
          const acc = accessoryControllers.get(pid);
          if (acc) acc.group.visible = next;
          syncZoneMasks();
          if (!loopRunning) requestRender();
          renderDockBody();
          renderBelowCards();
        });

        const nameBtn = document.createElement('button');
        nameBtn.type = 'button';
        nameBtn.className = 'fr-layer-name-btn';
        nameBtn.textContent = entry.product.name;
        nameBtn.addEventListener('click', () => {
          selectedLayerRank = selectedLayerRank === rank ? null : rank;
          for (const [idKey, acc] of accessoryControllers.entries()) {
            acc.setHighlight(idKey === pid && selectedLayerRank === rank);
          }
          applySurfaceFinishes();
          if (!loopRunning) requestRender();
          syncHudBadge();
          renderDockBody();
        });

        const swRow = document.createElement('div');
        swRow.className = 'fr-dock-swatches';
        swatches.forEach((sw, si) => {
          const sBtn = document.createElement('button');
          sBtn.type = 'button';
          sBtn.className = `sf-swatch-btn${si === swIdx ? ' is-active' : ''}`;
          sBtn.style.backgroundColor = sw.hex;
          sBtn.setAttribute('aria-label', `${entry.product.name} colorway ${sw.name}`);
          sBtn.addEventListener('click', () => {
            layerSwatches.set(pid, si);
            const acc = accessoryControllers.get(pid);
            if (acc) acc.setColor(sw.hex);
            applySurfaceFinishes();
            if (!loopRunning) requestRender();
            syncHudBadge();
            renderDockBody();
            renderBelowCards();
          });
          swRow.appendChild(sBtn);
        });

        pill.appendChild(visBtn);
        pill.appendChild(nameBtn);
        pill.appendChild(swRow);
        list.appendChild(pill);
      });
      dockBody.appendChild(list);
    } else if (dockTab === 'morph') {
      const grid = document.createElement('div');
      grid.className = 'fr-morph-grid';

      const sliders = [
        { key: 'heightCm', label: 'Height', min: MORPH_LIMITS.heightCm.min, max: MORPH_LIMITS.heightCm.max, step: 1, unit: 'cm' },
        { key: 'shoulder', label: 'Shoulders', min: MORPH_LIMITS.shoulder.min, max: MORPH_LIMITS.shoulder.max, step: 0.01, unit: 'x' },
        { key: 'waist', label: 'Waist', min: MORPH_LIMITS.waist.min, max: MORPH_LIMITS.waist.max, step: 0.01, unit: 'x' },
        { key: 'hip', label: 'Hip Proportion', min: MORPH_LIMITS.hip.min, max: MORPH_LIMITS.hip.max, step: 0.01, unit: 'x' },
      ];

      sliders.forEach((sl) => {
        const wrap = document.createElement('div');
        wrap.className = 'fr-morph-field';
        const top = document.createElement('div');
        top.className = 'fr-morph-label-row';
        const lbl = document.createElement('label');
        lbl.htmlFor = `fr-slider-${sl.key}`;
        lbl.textContent = sl.label;
        const valSpan = document.createElement('span');
        valSpan.textContent = sl.unit === 'cm' ? `${currentMorph[sl.key]} cm` : `${Math.round(currentMorph[sl.key] * 100)}%`;
        top.appendChild(lbl);
        top.appendChild(valSpan);

        const inp = document.createElement('input');
        inp.type = 'range';
        inp.id = `fr-slider-${sl.key}`;
        inp.min = String(sl.min);
        inp.max = String(sl.max);
        inp.step = String(sl.step);
        inp.value = String(currentMorph[sl.key]);
        inp.addEventListener('input', () => {
          const val = Number(inp.value);
          applyMorphUpdate({ [sl.key]: val });
          valSpan.textContent = sl.unit === 'cm' ? `${Math.round(val)} cm` : `${Math.round(val * 100)}%`;
        });
        wrap.appendChild(top);
        wrap.appendChild(inp);
        grid.appendChild(wrap);
      });

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'fr-action-btn fr-morph-reset';
      resetBtn.textContent = 'Reset Proportions';
      resetBtn.addEventListener('click', () => {
        currentMorph = normalizeMorph({}, edition);
        applyMorphUpdate(currentMorph);
        renderDockBody();
      });
      dockBody.appendChild(grid);
      dockBody.appendChild(resetBtn);
    } else {
      // Pose, Finish, Hair, Lighting & Camera Tab
      const studioWrap = document.createElement('div');
      studioWrap.className = 'fr-studio-row';

      // Pose Group
      const poseGroup = document.createElement('div');
      poseGroup.className = 'fr-preset-group';
      const pTitle = document.createElement('span');
      pTitle.className = 'fr-acc-label';
      pTitle.textContent = 'Pose:';
      poseGroup.appendChild(pTitle);
      POSE_PRESETS.forEach((pp) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `fr-preset-btn${pp.id === currentPoseId ? ' is-active' : ''}`;
        b.textContent = pp.label;
        b.addEventListener('click', () => {
          applyPose(pp.id);
          renderDockBody();
        });
        poseGroup.appendChild(b);
      });

      // Surface Finish & Hair Group
      const styleGroup = document.createElement('div');
      styleGroup.className = 'fr-preset-group';
      const fTitle = document.createElement('span');
      fTitle.className = 'fr-acc-label';
      fTitle.textContent = 'Finish:';
      styleGroup.appendChild(fTitle);
      FINISH_PRESETS.forEach((fp) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `fr-preset-btn${fp.id === currentFinishId ? ' is-active' : ''}`;
        b.textContent = fp.label;
        b.addEventListener('click', () => {
          currentFinishId = fp.id;
          viewport.setAttribute('data-fr-finish', currentFinishId);
          applySurfaceFinishes();
          if (!loopRunning) requestRender();
          renderDockBody();
        });
        styleGroup.appendChild(b);
      });

      const hTitle = document.createElement('span');
      hTitle.className = 'fr-acc-label';
      hTitle.textContent = 'Hair:';
      styleGroup.appendChild(hTitle);
      const hairSelect = document.createElement('select');
      hairSelect.className = 'fr-preset-select';
      hairSelect.setAttribute('aria-label', 'Select hairstyle');
      HAIR_STYLES.forEach((hs) => {
        const opt = document.createElement('option');
        opt.value = hs.id;
        opt.textContent = hs.label;
        if (hs.id === currentHairId) opt.selected = true;
        hairSelect.appendChild(opt);
      });
      hairSelect.addEventListener('change', () => {
        applyHair(hairSelect.value);
      });
      styleGroup.appendChild(hairSelect);

      // Lighting & Camera Group
      const envGroup = document.createElement('div');
      envGroup.className = 'fr-preset-group';
      const lTitle = document.createElement('span');
      lTitle.className = 'fr-acc-label';
      lTitle.textContent = 'Studio:';
      envGroup.appendChild(lTitle);
      LIGHTING_PRESETS.forEach((lp) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `fr-preset-btn${lp.id === currentLightingId ? ' is-active' : ''}`;
        b.textContent = lp.label;
        b.addEventListener('click', () => {
          applyLightingPreset(lp.id);
          renderDockBody();
        });
        envGroup.appendChild(b);
      });

      Object.values(CAMERA_PRESETS).forEach((cp) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `fr-preset-btn${cp.id === currentCameraId ? ' is-active' : ''}`;
        b.textContent = cp.label;
        b.addEventListener('click', () => {
          applyCameraPreset(cp.id);
          renderDockBody();
        });
        envGroup.appendChild(b);
      });

      const spinBtn = document.createElement('button');
      spinBtn.type = 'button';
      spinBtn.className = `fr-preset-btn${autoRotateOn ? ' is-active' : ''}`;
      spinBtn.textContent = autoRotateOn ? '360° Turntable: On' : '360° Turntable: Off';
      spinBtn.addEventListener('click', () => {
        autoRotateOn = !autoRotateOn;
        ensureLoopOrRender();
        renderDockBody();
      });
      envGroup.appendChild(spinBtn);

      studioWrap.appendChild(poseGroup);
      studioWrap.appendChild(styleGroup);
      studioWrap.appendChild(envGroup);
      dockBody.appendChild(studioWrap);
    }
  }

  function renderBelowCards() {
    cardsSection.textContent = '';
    const heading = document.createElement('div');
    heading.className = 'fr-below-head';
    heading.innerHTML = `<h2 class="sf-subtitle">Active 3D Styling Layers (${recipe.entries.length})</h2>`;
    cardsSection.appendChild(heading);

    const grid = document.createElement('div');
    grid.className = 'fr-preview-layers-grid';
    recipe.entries.forEach((entry) => {
      const piece = entry.product;
      const rank = entry.spec.layerRank;
      const vis = layerVisibility.get(rank) !== false;
      const swIdx = layerSwatches.get(piece.id) || 0;
      const sw = Array.isArray(piece.swatches) ? piece.swatches[swIdx] : null;
      const row = document.createElement('div');
      row.className = `fr-layer-card${vis ? '' : ' is-dimmed'}`;
      row.innerHTML = `
        <span class="fr-layer-num">0${rank}</span>
        <img src="${(sw && sw.image) || piece.image}" alt="" referrerpolicy="no-referrer">
        <div>
          <strong></strong>
          <span></span>
        </div>
        <div class="fr-layer-card-cta">
          <a href="/products/${encodeURIComponent(piece.id)}" data-spa-link class="sf-link-btn">Details</a>
        </div>
      `;
      row.querySelector('strong').textContent = piece.name;
      row.querySelector('span:not(.fr-layer-num)').textContent = `${sw ? sw.name : ''} · ${formatMoney(piece.price)}`;
      if (sw && sw.mediaFilter) row.querySelector('img').style.filter = sw.mediaFilter;
      grid.appendChild(row);
    });
    cardsSection.appendChild(grid);
  }

  function syncQuickActions() {
    const b = bridge();
    const slug = getLookSlug(recipe.look);
    const saved = Boolean(b && b.savedLooks && b.savedLooks.has(slug));
    saveLookBtn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    saveLookBtn.textContent = saved ? 'Look Saved ✓' : 'Save Look';

    const lookIds = recipe.entries.map((e) => e.product.id);
    const pricing = computeLookBundlePricing(lookIds);
    addLookBtn.textContent = `Add Look (${formatMoney(pricing.bundleTotal)})`;
  }

  function syncAllUI() {
    syncHudBadge();
    syncDockTabs();
    syncQuickActions();
    renderBelowCards();
  }

  // ---- Wire Collapse, Bag, Capture & Raycast ----
  dockToggle.addEventListener('click', () => {
    dockCollapsed = !dockCollapsed;
    dock.hidden = dockCollapsed;
    dockToggle.setAttribute('aria-expanded', dockCollapsed ? 'false' : 'true');
    dockToggle.textContent = dockCollapsed ? '▴ Show Controls' : '▾ Hide Controls';
  });

  saveLookBtn.addEventListener('click', () => {
    const b = bridge();
    if (!b || !b.savedLooks) return;
    const slug = getLookSlug(recipe.look);
    const added = b.savedLooks.toggle(slug);
    syncQuickActions();
    b.showToast(added ? `Saved ${recipe.look.name} to wishlist` : `Removed ${recipe.look.name}`);
  });

  addLookBtn.addEventListener('click', () => {
    const b = bridge();
    if (!b) return;
    const itemsToAdd = [];
    for (const entry of recipe.entries) {
      if (layerVisibility.get(entry.spec.layerRank) === false) continue;
      const v = b.getDefaultVariant(entry.product);
      if (!v) continue;
      const swIdx = layerSwatches.get(entry.product.id) || 0;
      const sw = Array.isArray(entry.product.swatches) ? entry.product.swatches[swIdx] : null;
      itemsToAdd.push({ id: v.id, quantity: 1, color: sw ? sw.name : '' });
    }
    if (itemsToAdd.length > 0) b.addToBag(itemsToAdd);
  });

  captureBtn.addEventListener('click', () => {
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    try {
      const dataUrl = renderer.domElement.toDataURL('image/png');
      snapStrip.hidden = false;
      snapStrip.innerHTML = `
        <div class="fr-snap-card">
          <img src="${dataUrl}" alt="Captured 3D Fitting Room look snapshot">
          <div>
            <strong>${recipe.look.name} — 3D Studio Render</strong>
            <p>${currentMorph.heightCm} cm · ${getFinishPreset(currentFinishId).label} · ${getLightingPreset(currentLightingId).label}</p>
          </div>
          <a href="${dataUrl}" download="${getLookSlug(recipe.look)}-3d-fitting.png" class="sf-add-btn">Download PNG</a>
        </div>
      `;
      const b = bridge();
      if (b) b.showToast('3D studio look captured cleanly');
    } catch {
      const b = bridge();
      if (b) b.showToast('Capture unavailable on this canvas');
    }
  });

  const raycaster = new THREE.Raycaster();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastHoverCheck = 0;

  function updatePointerCoords(e) {
    if (!renderer) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  }

  if (renderer) {
    renderer.domElement.addEventListener('pointerdown', (e) => {
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) return;
      if (!updatePointerCoords(e)) return;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveObjects, true);
      if (hits.length > 0) {
        const hitRank = hits[0].object.userData.layerRank;
        const hitPid = hits[0].object.userData.productId;
        selectedLayerRank = selectedLayerRank === hitRank ? null : hitRank;
        for (const [idKey, acc] of accessoryControllers.entries()) {
          acc.setHighlight(idKey === hitPid && selectedLayerRank === hitRank);
        }
        applySurfaceFinishes();
        if (!loopRunning) requestRender();
        syncHudBadge();
        if (dockTab === 'layers') renderDockBody();
      }
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      if (!updatePointerCoords(e)) return;
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveObjects, true);
      const hitPid = hits.length > 0 ? hits[0].object.userData.productId : null;
      if (hitPid !== hoveredProductId) {
        hoveredProductId = hitPid;
        renderer.domElement.style.cursor = hitPid ? 'pointer' : 'grab';
        for (const [idKey, acc] of accessoryControllers.entries()) {
          const entry = recipe.entries.find((en) => en.product.id === idKey);
          const isSel = entry && selectedLayerRank === entry.spec.layerRank;
          acc.setHighlight(isSel || idKey === hoveredProductId);
        }
        applySurfaceFinishes();
        if (!loopRunning) requestRender();
      }
    });
  }

  let resizeObs = null;
  if ('ResizeObserver' in window && renderer && camera) {
    resizeObs = new ResizeObserver(() => {
      if (isDisposed || !canvasMount) return;
      const w = Math.max(300, canvasMount.clientWidth);
      const h = Math.max(300, canvasMount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
      if (!loopRunning) requestRender();
    });
    resizeObs.observe(canvasMount);
  }

  const unsubSaved =
    bridge() && bridge().savedLooks && typeof bridge().savedLooks.onChange === 'function'
      ? bridge().savedLooks.onChange(() => syncQuickActions())
      : null;

  syncAllUI();
  initAtelierRigAndOutfit();

  activeController = {
    dispose() {
      isDisposed = true;
      loopRunning = false;
      if (frameId) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        frameId = 0;
      }
      if (resizeObs) resizeObs.disconnect();
      if (typeof unsubSaved === 'function') unsubSaved();
      clearOutfitInstances();
      if (hairWrapper) {
        hairWrapper.traverse((o) => {
          if (o.isMesh && o.geometry) o.geometry.dispose();
          if (o.isMesh && o.material) o.material.dispose();
        });
      }
      if (bodyGroup) {
        bodyGroup.traverse((o) => {
          if (o.isMesh && o.geometry) o.geometry.dispose();
          if (o.isMesh && o.material) {
            if (Array.isArray(o.material)) o.material.forEach((m) => m && m.dispose());
            else o.material.dispose();
          }
        });
      }
      if (plinthGroup) {
        plinthGroup.traverse((o) => {
          if (o.isMesh && o.geometry) o.geometry.dispose();
          if (o.isMesh && o.material) o.material.dispose();
        });
      }
      if (studioFloor) {
        studioFloor.geometry.dispose();
        studioFloorMat.dispose();
      }
      if (pmremEnvTex) pmremEnvTex.dispose();
      if (controls) controls.dispose();
      if (renderer) renderer.dispose();
    },
  };

  return activeController;
}

window.addEventListener('atelier:fitting-room-mounted', (e) => {
  const detail = (e && e.detail) || {};
  mountFittingRoomStage(detail);
});

window.addEventListener('atelier:route-change', (e) => {
  const route = e && e.detail;
  if (!route || route.view !== 'fitting-room') {
    disposeFittingRoom();
  }
});
