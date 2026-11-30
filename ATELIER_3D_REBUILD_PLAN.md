# Runway Atelier — 3D Fitting Room v2 Rebuild Architecture Plan

**Date:** 2026-11-29  
**Objective:** Replace primitive geometric procedural mannequins/clothes with an industry-grade, anatomically sculpted, rigged WebGL Fitting Room using MakeHuman **CC0-1.0 Public Domain** humanoid rigs, layered `.glb` garment meshes, synchronized body morph targets, bone-level occlusion (`_CCZONE`), runway animations, and curated studio PBR fabric materials.

---

## 1. Diagnosis of v1 Defects

Inspection of v1 (`mannequin.js` + `garments.js`) revealed fundamental structural and aesthetic failures:
- **Toy-like silhouettes:** Revolving torso cones (`LatheGeometry`) paired with isolated spheres for shoulders and straight cylinder sleeves/trouser legs looked stiff and robotic.
- **Disconnected joints:** Footwear, belts, lapels, and collars sat as rigid floating primitives rather than contoured draped cloth.
- **Static doll aesthetic:** Fixed stiff upright posture with zero anatomical face structure, hair silhouette, or natural garment motion.

---

## 2. Target Architecture (v2 — Rigged CC0 Human + Layered GLB Studio)

### 2.1 Local Asset Foundation (`/public/assets/models/`, 100% CC0-1.0)
All assets are hosted locally under Express static serving (zero external network fetches, zero 404s):
- **Human Base Rig:** `base_body.glb` (53-bone MPFB humanoid skeleton, sculpted head/face/eyes/lashes/brows, 92 synchronized morph targets, CC0 grayscale-normalized skin albedo + normal map, `_CCZONE` vertex zone bitmask).
- **Skeleton Morph Calibration:** `base_body.joints.json` (rest joint coordinates + per-morph world-space bone deltas for accurate pivot realignment across height/gender/muscle/weight morphs).
- **Garment `.glb` Wardrobe:** `clothing_trenchcoat.glb`, `clothing_jacket.glb`, `clothing_hoodie.glb`, `clothing_shirt.glb`, `clothing_tshirt.glb`, `clothing_jeans.glb`, `clothing_skirt.glb`, `clothing_shorts.glb`, `clothing_shoes.glb`, `clothing_boots.glb`, plus base undergarments (`clothing_briefs.glb`, `clothing_panties.glb`, `clothing_bra.glb`).
- **Editorial Hairstyles:** `hair_long01.glb`, `hair_bob02.glb`, `hair_ponytail01.glb`, `hair_short02.glb`, `hair_short04.glb` (selectable per edition or look).
- **Motion Clips:** `animations/idle_breathe.json`, `animations/idle_look.json`, `animations/walk.json`, `animations/index.json` (rotation-only tracks applied cleanly onto any morphed skeleton).

### 2.2 Modular Code Decomposition (`public/fitting-room/`)
1. **`fit-math.js`** — Pure catalog-to-3D recipe resolver mapping all 27 Women's & Men's SKUs to real GLB garment slots (`clothingKey`), hair defaults, studio lighting rigs, camera presets, material weave/finish specs, and normalized MakeHuman morph weights (plus `corr_*` corrective blendshapes).
2. **`clothing-mask.js`** — Pure `_CCZONE` bitmask triangle filter utility: dynamically hides covered skin and inner garment triangles whenever higher-layer items (`shoes`, `bottoms`, `top`, `outerwear`) are worn, preventing skin or base-layer poke-through while restoring full geometry immediately when layers toggle off.
3. **`skeleton-rig.js`** — Computes exact morphed world bone coordinates from `base_body.joints.json`, updates `Skeleton` bone offsets + bind inverses, binds attached garment/hair `SkinnedMesh`es to the master skeleton, and converts canonical quaternion frame JSON tracks into retargeted `THREE.AnimationClip` instances.
4. **`materials.js`** — Studio PBR fabric shading: retains baked `.glb` luminance seam/pocket/stitch maps while applying exact swatch hex tints, paired procedural micro-weave `bumpMap`s (`wool-twill`, `gabardine-twill`, `selvedge-denim`, `silk-satin`, `ribbed-knit`, `merino-knit`, `loopback-fleece`, `cotton-jersey`, `leather`, `nubuck`), and toggles cleanly between **Natural Model** skin/hair rendering and **Couture Bisque Mannequin** finish.
5. **`accessories.js`** — Sculpted Layer 05 finishing pieces (`w-taupe-tote`, `utility-twill-cap`, `ribbed-knit-marvin`) parented directly onto live animated bones (`clavicle_r`/`upperarm_r` for the tote strap, `head` bone for headwear) so accessories track breathing and runway stride naturally.
6. **`scene.js`** — Unified Three.js studio stage (`RoomEnvironment` IBL, 3-point warm/cool/noir studio lighting, seamless radial cyclorama pedestal, progress loader overlay, `OrbitControls`, `isSoftwareGl` detection + `afterDraw` pacing, pose selector (`Idle`, `Look`, `Runway Walk`), finish toggle (`Studio Model` / `Couture Form`), hairstyle selector, raycast garment inspection, body morph sliders, and crisp PNG snapshot export).

---

## 3. Execution Phases & Verification Gates

- **Phase A (Core Logic & Rig Math):** Update `fit-math.js`, create `clothing-mask.js` & `skeleton-rig.js`, add comprehensive unit tests in `fit-math.test.js` & `clothing-mask.test.js`. Gate: `node --test` passes 100%.
- **Phase B (Materials, Accessories & 3D Studio Stage):** Rebuild `materials.js`, create `accessories.js`, rewrite `scene.js` cleanly against `GLTFLoader` (retiring boxy `mannequin.js`/`garments.js`), and refine Dock UI tabs in `styles.css` & `package.json` lint list. Gate: `npm run lint` + `compile_applet` + `lint_applet` pass.
- **Phase C (Visual Browser QA & Critique):** Launch Chromium via `playwright-cli`, inspect Women's Look 01 & Look 04 (Trench + Scarf/Coat/Bottoms/Sneakers), Men's Look 01 & Look 04 (Hoodie + Denim + Cap), Body Morph slider changes, Finish toggle (`Model` vs `Mannequin`), Pose toggle (`Runway Walk`), swatch swaps, and `390x844` mobile layout via captured screenshots. Fix all visible clipping, lighting, framing, or proportion issues, then run final verification before delivery.
