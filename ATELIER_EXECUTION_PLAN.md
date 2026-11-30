# Runway Atelier — Master Remediation & 3D Fitting Room Execution Plan

**Reference Audit:** [`docs/fashion-atelier-theme-audit-1.md`](./docs/fashion-atelier-theme-audit-1.md)  
**Repository Architecture:** Express SPA (`server.js`) + Modular ES Storefront (`public/*.js`, `public/fitting-room/*.js`) + Node Test Runner (`node:test`)  
**Started:** 28 November 2026

---

## 1. Baseline Reconciliation (Audit Findings vs. Current Codebase)

Before implementing changes, every finding in `docs/fashion-atelier-theme-audit-1.md` was verified directly against `public/catalog.js`, `public/runway.js`, `public/index.html`, `public/styles.css`, and `server.js`:

| Audit Finding | Verified Codebase State | Resolution Plan |
|---|---|---|
| **§3.1 No Real Product Detail Pages (PDP)** | Products open only a small Quick View `<dialog>` (`#quick-view-dialog`); no dedicated `/products/:id` view, fabric/care specs, complete-the-look cross-links, or 3D Fitting Room launch. | **Phase 2:** Dedicated `/products/:id` SPA view & route with multi-angle gallery, colorway binding, size selector + size guide, fabric & care accordion, Complete the Look cards, SEO `<title>`/JSON-LD injection, and `"Try in 3D Fitting Room"` CTA. |
| **§3.2 & §7.3 Cart & Full Look Bundle** | `StylingBag` persists to `localStorage` and handles quantities/shipping progress, **but** `_addAllLook` blocks when cards aren't manually touched, cart totals do not apply the promised **10% Full Look Edit bundle discount**, and there is no interactive Checkout + Order Confirmation flow. | **Phase 1:** Fix `_addAllLook` to add complete looks cleanly, implement live 10% Full Look Edit bundle discount detection inside `StylingBag`, and build an interactive Checkout & Order Confirmation modal/drawer flow with receipt summary. |
| **§3.3 Navigation & Supporting Templates** | Header nav links are `#anchor` hashes; `server.js` already serves SPA fallback `* -> index.html`. No `/collections/:handle`, `/search`, `/fitting-room`, or `/pages/*` views. | **Phase 2:** Real History-API router supporting `/`, `/collections/:gender`, `/products/:id`, `/looks/:slug`, `/fitting-room`, `/search`, `/pages/about`, `/pages/shipping`, `/pages/contact`. |
| **§3.4 Women / Men Persistence & Deep Links** | Header toggle switches `#runway` only; collection grid filter does not sync automatically; URL query params (`?gender=men&look=03`) are not preserved across reloads. | **Phase 2:** Bi-directional URL + `localStorage` state sync across Header, Runway carousel, Lookbook, Collection grid, and 3D Fitting Room. |
| **§7.1 Broken Variant → Media Swatches** | Confirmed critical mismatches in `public/catalog.js`: `w-taupe-tote` Stone Merino points to a knit beanie; `w-boxy-black-tee` & `tshirt` dark swatches point to a hoodie; `w-espresso-loafers` points to boots; `w-satin-maxi-skirt` points to trousers; `w-cream-trousers` points to jeans; cap/beanie alternate swatches swap silhouettes. | **Phase 1:** Remap every swatch to same-silhouette media with calibrated colorway CSS filter treatments (`mediaFilter` + `previewNote`), sync swatch state across cards, Quick View, PDP, and Bag thumbnails, and add automated regression assertions in `public/catalog.test.js`. |
| **§7.2 Product Data Hygiene** | Men's footwear carries `brand: 'Nikey | Password: 1'` & `type: 'From the original lookbook'`; titles read `'Tshirt'`, `'Sweatshirt'`, `'Sweatshirt Plus'`, `'Hoodie Black'`, `'Hoodie'`; product URLs point externally. | **Phase 1:** Standardize editorial titles, vendor labels, fabric specs, and internal `/products/:id` URLs across all 27 SKUs. |
| **§3.5 Search, Accounts, Saved Looks & Lighting** | Archive has local search input, but header lacks predictive search drawer, Runway lighting filter (`look-filters.js`) is unmounted in DOM, and Wishlist does not save/share complete looks or studio preferences. | **Phase 1 & Phase 2:** Wire Lighting Preset control (`Studio`, `Warm`, `Cool`, `Noir`), Header Predictive Search modal/route, Saved Looks + Share Look deep-link copy, and Client Atelier Profile / Order History drawer. |
| **§8 Atelier Fitting Room (3D)** | No Three.js / WebGL viewer installed (`package.json` only has `express`). | **Phase 3:** Install `three`, serve `/vendor/three` cleanly in `server.js`, and build a composite 3–12 part articulated 3D Mannequin & layered 3D Wardrobe system covering Women's & Men's proportions, all 12 Runway Looks, all 27 catalog pieces, procedural canvas fabric textures (`SRGBColorSpace` + bump/roughness), proportion sliders, lighting presets, layer toggles, raycast inspection, and PNG look capture. |
| **§3.6 & §7.4 Mobile Polish & Accessibility** | Need clean sweep across `375px`, `390px`, `430px`, and `1440px` after all commerce and 3D additions. | **Phase 4:** Full responsive audit, touch target check, keyboard navigation & ARIA audit, zero horizontal overflow verification, and final sign-off. |

---

## 2. Phase-by-Phase Roadmap & Verification Gates

### Phase 1 — Data Hygiene, Variant Media Integrity, Lighting Filter & Cart Bundle Loop
- **Status:** `[x] Completed`
- **Scope:**
  1. Clean all 27 SKUs in `public/catalog.js` (remove `"Nikey | Password: 1"`, `"From the original lookbook"`, prototype slugs, and external Shopify URLs).
  2. Eliminate all cross-category variant image mismatches (`w-taupe-tote`, `w-espresso-loafers`, `w-ankle-boots`, `w-cream-trousers`, `w-satin-maxi-skirt`, `w-ivory-ribbed-tank`, `w-boxy-black-tee`, `tshirt`, `w-charcoal-blazer`, `w-olive-trench`, `utility-twill-cap`, `ribbed-knit-marvin`) using matching-silhouette imagery + tonal `mediaFilter` and honest colorway preview indication.
  3. Wire `public/look-filters.js` into Runway stage (`Studio` · `Warm` · `Cool` · `Noir`) cleanly inside Runway controls without cluttering the stage.
  4. Implement `computeCartSummary()` in `public/catalog.js` with live 10% Full Look Edit bundle discount detection, fix `_addAllLook` in `RunwaySection`, bind swatch colorway + `mediaFilter` to Bag thumbnails, and build interactive Checkout + Order Confirmation flow in `#bag-dialog`.
- **Verification Gate:**
  - `npm run lint` passes.
  - `node --test public/*.test.js` passes (including strict swatch-silhouette integrity + cart bundle discount tests).
  - Playwright browser verification confirms variant swatch switching shows same silhouette, `Add all X pieces` populates Bag with 10% discount, and checkout creates confirmation receipt with zero console/network errors.
  - Local `git commit` for Phase 1.

---

### Phase 2 — Multi-View Architecture, Dedicated PDPs, URL State & Predictive Search
- **Status:** `[x] Completed`
- **Scope:**
  1. Implement History-API SPA router (`public/router.js` + unit tests `public/router.test.js`) supporting `/`, `/collections/:gender`, `/products/:id`, `/looks/:slug`, `/fitting-room`, `/search`, and `/pages/about|shipping|contact`.
  2. Sync active gender (`women` / `men`), runway look (`?look=01..06`), and collection filters persistently across Header, Runway, Archive Grid, and URL query state.
  3. Build full **Product Detail Page (PDP)** view with breadcrumb, multi-angle media gallery, colorway swatches, context-aware sizing + Size Guide trigger, Fabric/Care/Sizing accordion, **Complete the Look** recommendations, `"View in 3D Fitting Room"` button, and Schema.org Product JSON-LD meta updates.
  4. Build **Header Predictive Search** overlay (`/search` route + live instant filtering across titles, fabrics, brands, and looks), **Save/Share Complete Look** actions inside Runway, and dedicated **About / Shipping & Returns / Contact** supporting views linked from the Footer.
- **Verification Gate:**
  - `npm run lint` + `node --test public/*.test.js` pass (including router parsing & search query unit tests).
  - Playwright verification covers direct reload on `/products/w-olive-trench`, `?gender=men&look=03`, Header Search query, and Footer page links.
  - Local `git commit` for Phase 2.

---

### Phase 3 — Atelier Fitting Room (3D WebGL / Three.js)
- **Status:** `[x] Completed`
- **Scope:**
  1. Install `three` npm package and expose `/vendor/three` cleanly via `server.js` with an import map in `public/index.html` (zero external CDN dependency, zero 404s).
  2. Build modular 3D engine under `public/fitting-room/`:
     - `fit-math.js` (pure proportion, layer visibility & color mapping math, tested via `fit-math.test.js`).
     - `materials.js` (procedural 2D `<canvas>` fabric textures: virgin wool weave, brushed twill, indigo denim warp/weft, bias silk sheen, ribbed cotton knit, pebbled calfskin leather — `SRGBColorSpace` on albedo maps + bump/roughness maps + anisotropy).
     - `mannequin.js` (composite multi-part sculpted `THREE.Group` articulated Women's & Men's mannequin using `LatheGeometry`, torso/pelvis/limb/head/neck/plinth joints — never single-primitive placeholders — with live height, shoulder, waist, and hip morphing).
     - `garments.js` (layered procedural 3D garment builders for all 5 architectural layers: `01 Footwear` loafers/boots/sneakers, `02 Bottoms` wide trousers/pleated skirt/denim, `03 Base` ribbed tank/boxy tee, `04 Outerwear` trench coat/oversized blazer/ribbed cardigan/crewneck/hoodie, `05 Accessories` shoulder tote/6-panel cap/knit beanie).
     - `scene.js` (Three.js studio stage with `RoomEnvironment` PMREM reflections, 3 lighting presets matching editorial grading, `isSoftwareGl` detection + `afterDraw` pacing + coalesced `requestRender()`, OrbitControls 360° + camera presets, raycast garment inspection, and PNG look capture).
  3. Build ergonomic collapsible bottom HUD dock + slide-over look/garment configurator inside `#fitting-room` section/route, plus `"Open in 3D Fitting Room"` triggers from Runway, Lookbook, and PDP, and a clean 2D fallback if WebGL is unavailable.
- **Verification Gate:**
  - `npm run lint` + `node --test public/*.test.js` pass (including `fit-math.test.js`).
  - Playwright browser verification captures live screenshots of Women's & Men's 3D mannequins wearing styled looks, garment layer toggle, colorway swap, lighting switch, camera preset, and `"Capture Look"` export with zero WebGL/console errors.
  - Local `git commit` for Phase 3.

---

### Phase 4 — Mobile Refinement, Accessibility, Performance & Audit Sign-Off
- **Status:** `[x] Completed`
- **Scope:**
  1. Audit and refine responsive layouts at `375px`, `390px`, `430px`, and `1440px` across Homepage Runway, PDP, Collection Grid, Cart/Checkout Drawer, Search, Supporting Pages, and 3D Fitting Room.
  2. Verify keyboard focus management, ARIA roles/labels, WCAG contrast, zero `backdrop-filter` over WebGL, and zero horizontal overflow.
  3. Re-audit all items in `docs/fashion-atelier-theme-audit-1.md` Section 6 ("Definition of Ready to Sell") and mark completed checkboxes in this execution plan.
- **Verification Gate:**
  - `compile_applet`, `lint_applet`, `node --test public/*.test.js`, and final Playwright desktop + mobile screenshot inspection pass cleanly.
  - Local `git commit` for Phase 4.

---

## 3. Execution Log

*(Updated after each completed phase)*
- **Baseline (2026-11-28):** Local repository initialized, audit specification archived under `docs/fashion-atelier-theme-audit-1.md`, master plan recorded in `ATELIER_EXECUTION_PLAN.md`.
- **Phase 1 Completed (2026-11-28):** Standardized all 27 catalog SKUs (removed prototype vendors/names/URLs), eliminated cross-silhouette swatch mismatches using calibrated `mediaFilter` + preview labels, mounted the Runway lighting filter bar (`Studio` · `Warm` · `Cool` · `Noir`), fixed `Add all pieces`, implemented 10% Full Look Edit bundle discount detection (`computeCartSummary`), and built the Checkout & Order Confirmation flow. Verified with `npm run lint`, `node --test public/*.test.js` (22/22 passing), and headless Chromium verification + visual screenshot inspection (`0` console/page errors, `Order #ATL-2947`).
- **Phase 2 Completed (2026-11-29):** Implemented History-API SPA router (`public/router.js`), predictive & full-page catalog search (`public/search.js`), dedicated `/products/:id` PDP view (`#pdp-view` with multi-angle gallery, swatch filter notes, size selector, accordion details, `"View in 3D Fitting Room"`, `"Complete the Look"` cards, and `schema.org/Product` JSON-LD), supporting `/pages/about|shipping|contact` routes, `/fitting-room` launchpad scaffold, bidirectional URL/Runway/Archive gender & look sync, and Save/Share Look actions inside `#bag-dialog`. Verified with `npm run lint`, `node --test public/*.test.js` (27/27 passing), and headless Chromium + visual screenshot inspection (`p2-men-look03.png`, `p2-pdp-trench.png`, `p2-search.png`; `0` console/404 errors, `overflow: false`, `3` filtered women's footwear cards).
- **Phase 3 Completed (2026-11-29):** Installed `three` (`^0.187.0`), mounted `/vendor/three` cleanly in `server.js`, and implemented the modular WebGL Fitting Room engine (`public/fitting-room/fit-math.js`, `materials.js`, `mannequin.js`, `garments.js`, `scene.js`) with multi-part articulated Women's & Men's mannequins (`LatheGeometry` limbs/torso/head + travertine plinth), procedural canvas fabric shaders (`SRGBColorSpace` albedo + bump/roughness maps), all 27 catalog pieces layered across Ranks `01–05`, real-time body proportion morphing (`heightCm`, `shoulder`, `waist`, `hip`), `Daylight Gallery` / `Warm Golden Hour` / `Noir Runway` studio presets, `OrbitControls` + 4 camera framing presets, raycast garment inspection, layer visibility toggles, colorway swaps, `isSoftwareGl` rendering cadence, and PNG snapshot export. Verified cleanly in headless Chromium (`0` WebGL/console errors) and unit-tested (`fit-math.test.js`).
- **Phase 4 Completed (2026-11-29):** Executed full multi-viewport responsiveness and accessibility sweep across `375x812`, `390x844`, `430x932`, and `1440x900` (`/` , `/collections/women`, `/products/w-olive-trench`, `/search?q=merino`, `/pages/contact`, `/fitting-room`) with `0` horizontal overflows and `0` unlabeled controls, refined mobile `< 420px` header sizing and mobile Fitting Room HUD stacking above the canvas, calibrated Full Look camera framing (`[0.34, 1.05, 4.35]`, target `[0, 0.64, 0]`), removed temporary verification artifacts, and passed `npm run lint`, `node --test` (`33/33`), `compile_applet`, and `lint_applet`.
