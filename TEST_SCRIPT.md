# End-to-End QA & Test Script — Try the Look (Runway Atelier)

Use this test script to verify UI, UX, responsive layout, accessibility, persistence, and backend/asset serving across the entire storefront. Execute Section 1 and Section 2 in a terminal first, then walk through Sections 3–6 in a browser (desktop and mobile viewports).

---

## 1. Automated Verification (CLI)

Run these commands from the project root before any manual browser pass.

### 1.1 Syntax & Lint Check
```bash
npm run lint
```
- **Expected:** Exits `0` after syntax-checking `server.js`, `public/theme-presets.js`, `public/size-guide.js`, `public/catalog.js`, `public/look-filters.js`, `public/router.js`, `public/search.js`, `public/runway-layout.js`, `public/runway.js`, and `public/store-views.js`.

### 1.2 Unit & Catalog Logic Suite
```bash
node --test public/*.test.js
```
- **Expected:** `35/35` tests pass across:
  - `public/catalog.test.js`: 6 Men's looks & 6 Women's looks strict bottom-to-top ordering (`1 Footwear -> 2 Bottoms -> 3 Tee/Tank -> 4 Knit/Outerwear`), pin Y-coordinate ordering, 10% bundle pricing & bag bundle discount deduction (including partial removal & multi-look edge cases), canonical colorway resolution, category filtering across all 27 SKUs (13 Men / 14 Women), collection search/gender/wishlist/sort queries, lookbook hotspot & primary swatch parity, clean copy/URL hygiene, `$250` free-shipping progress math, and smart midpoint default size & variant swap helpers.
  - `public/size-guide.test.js`, `public/theme-presets.test.js`, `public/look-filters.test.js`, `public/router.test.js`, `public/runway-layout.test.js`, and `public/search.test.js`.

### 1.3 Production Static Build Check
```bash
npm run build
```
- **Expected:** Exits `0` with `Static build verified`.

### 1.4 Stylesheet Integrity & Class Parity Audit
```bash
node -e '
const fs = require("fs");
const css = fs.readFileSync("public/styles.css", "utf8");
const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
let depth = 0, minDepth = 0;
for (const ch of clean) {
  if (ch === "{") depth++;
  else if (ch === "}") { depth--; if (depth < minDepth) minDepth = depth; }
}
const defs = new Set([...css.matchAll(/--([a-zA-Z0-9_-]+)\s*:/g)].map(m => "--" + m[1]));
const html = fs.readFileSync("public/index.html", "utf8");
for (const m of html.matchAll(/--([a-zA-Z0-9_-]+)\s*:/g)) defs.add("--" + m[1]);
const js = fs.readFileSync("public/runway.js", "utf8");
for (const m of js.matchAll(/setProperty\(\x27(--[a-zA-Z0-9_-]+)\x27/g)) defs.add(m[1]);
const uses = [...css.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,|\))/g)].map(m => ({ name: m[1], hasFallback: m[0].endsWith(",") }));
const missing = [...new Set(uses.filter(u => !u.hasFallback && !defs.has(u.name)).map(u => u.name))];
const rwCss = [...new Set([...clean.matchAll(/\.(rw__[a-zA-Z0-9_-]+)/g)].map(m => m[1]))];
const unusedRw = rwCss.filter(cls => !html.includes(cls) && !js.includes(cls));
console.log({ braceDepth: depth, minDepth, missingVarsNoFallback: missing, unusedRwClasses: unusedRw });
if (depth !== 0 || minDepth < 0 || missing.length || unusedRw.length) process.exit(1);
'
```
- **Expected:** `{ braceDepth: 0, minDepth: 0, missingVarsNoFallback: [], unusedRwClasses: [] }`.

---

## 2. Backend & Static Asset Delivery Tests (`server.js`)

Start the server (`npm start` or verify port `3000` is active) and run the checks below.

### 2.1 Port, Mounts & SPA Fallback
| ID | Check / Request | Expected Result |
|---|---|---|
| BE-01 | `PORT=3000 npm start` | Process listens on `http://0.0.0.0:3000` with no startup exceptions. |
| BE-02 | `curl -sI http://localhost:3000/` | `HTTP/1.1 200 OK`, `Content-Type: text/html; charset=UTF-8`, `X-Content-Type-Options: nosniff`. |
| BE-03 | `curl -s http://localhost:3000/health` | `200 OK` returning `{"ok":true}`. |
| BE-04 | `curl -sI http://localhost:3000/styles.css` & `/runway.js` & `/catalog.js` & `/size-guide.js` | All return `200 OK` with matching CSS / JS MIME types (`text/css`, `text/javascript` or `application/javascript`). |
| BE-05 | `curl -sI http://localhost:3000/assets/women-look-1.webp` & `/assets/editorial-studio-campaign.jpg` | Both return `200 OK` (`image/*`) from `public/assets`. |
| BE-06 | `curl -sI http://localhost:3000/src/assets/images/lookbook_women_campaign_1795791237395.jpg` | Returns `200 OK` (`image/jpeg`) from the `/src/assets` Express static mount. |
| BE-07 | `curl -sI http://localhost:3000/assets/missing.jpg`, `/missing.js`, `/api/missing`, `/catalog.test.js` | All return `404 Not Found` (never `200 OK` HTML). |
| BE-08 | `curl -sI http://localhost:3000/non-existent-route` | Clean extensionless client route returns `200 OK` with `public/index.html` (no unhandled 500 or stack trace leak). |
| BE-09 | Custom `PORT` override (`PORT=4123 node server.js`) | Server binds to `4123` instead of `3000` without hardcode failures. |

### 2.2 Full Local & External Media Integrity Sweep
Run this script against the live local server to ensure every referenced image across HTML and `public/catalog.js` loads with `200 OK` and an `image/*` MIME type:
```bash
node --input-type=module -e '
import { ALL_COLLECTION_ITEMS, CATALOG_DATA, LOOKBOOK_EDITS } from "./public/catalog.js";
const base = "http://localhost:3000";
const urls = new Set(["/assets/editorial-studio-campaign.jpg"]);
for (const l of [...CATALOG_DATA.looks, ...CATALOG_DATA.womenLooks]) {
  urls.add(l.image);
  if (l.thumbImage) urls.add(l.thumbImage);
}
for (const e of LOOKBOOK_EDITS) urls.add(e.image);
for (const it of ALL_COLLECTION_ITEMS) {
  urls.add(it.image);
  if (it.hoverImage) urls.add(it.hoverImage);
  for (const sw of it.swatches || []) if (sw.image) urls.add(sw.image);
}
let failed = 0;
for (const u of urls) {
  const target = u.startsWith("http") ? u : new URL(u.replace(/^\.\//, "/"), base).toString();
  const res = await fetch(target, { method: "HEAD" });
  const ct = res.headers.get("content-type") || "";
  if (!res.ok || !ct.startsWith("image/")) {
    console.error("FAIL", res.status, ct, target);
    failed++;
  }
}
console.log(`Checked ${urls.size} unique media URLs; failures: ${failed}`);
if (failed) process.exit(1);
'
```
- **Expected:** `failures: 0` across all ~50+ unique product, swatch, lookbook, and runway URLs, each serving `image/*`.

---

## 3. UI & Responsive Layout QA

Test each checkpoint at **Desktop (`1440×900`)**, **Short Desktop (`1280×620`)**, **Tablet (`900×768`)**, **Mobile (`375×812`)**, **Small Mobile (`320×568`)**, and **Landscape Mobile (`740×480`)**.

### 3.1 Top Announcement Bar & Site Header
| ID | Viewport | Check | Pass Criteria |
|---|---|---|---|
| UI-01 | All | Announcement bar | Centered single-line uppercase copy, prev/next chevrons and close `×` aligned cleanly with no text overlap at `320px`–`1440px`. |
| UI-02 | Desktop (`1440px`) | Header composition | Shows inline Maison Atelier SVG emblem + `Maison Atelier` wordmark, `Women \| Men` switcher immediately after brand, clean deduplicated nav links (`Runway`, `Lookbook`, `Collection`, `Style Guide`, `Our Craft`, `Size Guide`), search trigger, and Bag button (`0`) on one single line (`76px` tall). |
| UI-03 | Tablet (`900px`) | Header wrapping | `.brand-wordmark` and secondary nav links adapt cleanly; `Women \| Men` stays visible and never wraps onto a second row. |
| UI-04 | Mobile (`390px` & `320px`) | Header overflow | Displays emblem, `Women \| Men`, Search, Bag icon, and Mobile Menu button (`44x44` hit targets) opening `#mobile-nav-drawer` with zero horizontal scroll. |

### 3.2 Hero Runway Stage & Model Headroom
| ID | Viewport | Check | Pass Criteria |
|---|---|---|---|
| UI-05 | Desktop / Tablet / Mobile / Short | Model head & feet clearance | Switch through **all 6 Women's looks** and **all 6 Men's looks**. Every active model's head, hair, and shoes sit completely inside the stage with clear air at top and floor shadow anchored beneath shoes (`left: 52%` Women, `58%` Men). Zero clipped heads. |
| UI-06 | Desktop / Short (`620px` h) | Right shopping panel containment | Look panel header (`In this look / X pieces`), scrollable `.rw__items` list, and pinned `.rw__bundle` (`Full Look Edit` + CTA button) remain 100% inside `<runway-section>`. Panel items scroll internally; bundle footer never bleeds downward onto `.sf-marquee` ("the sliding text"). |
| UI-07 | Mobile (`375px`) | Stacked runway & marquee separation | Runway stage (`min-height: 460px`), walk progress line, rounded top `.rw__panel`, horizontal swipeable item cards, and `Add Look 0X` button stack cleanly above `.sf-marquee` with zero overlap. |
| UI-08 | Landscape Mobile (`740×480`) | Short-screen headroom | `.rw__left` relaxes to `320px–480px`, `.rw__sub` hides below `520px` height, and models remain unclipped. |

### 3.3 Marquee, Editorial Lookbook & Archive Collection Framing
| ID | Section | Check | Pass Criteria |
|---|---|---|---|
| UI-09 | `.sf-marquee` | Infinite ticker | Continuous smooth scrolling band beneath `<runway-section>`; pauses on hover; sits cleanly on `#F3EFEA` surface with 1px top/bottom `#E5DFD7` borders. |
| UI-10 | `#lookbook` | 3:4 portrait frames | Two cards side-by-side on desktop (`1` column `< 750px`). Both models' heads are fully framed (`object-position: center 14%`). |
| UI-11 | `#collection` | Card image aspect ratio & framing | Cards render in `4:5` `#F3EFEA` frames: transparent cutouts (`.is-cutout`, e.g., sneakers/tees/men's looks) use padded `object-fit: contain` (no cropped soles or sleeves); editorial look portraits (`.is-model-photo`) use `center 14%`; flatlays fill cleanly. |
| UI-12 | `#collection` | Hover secondary image swap | Hovering desktop cards with alternate angles fades out primary image and reveals `.sf-card-img-hover` on opaque `#F3EFEA` background — **zero ghost bleed-through** when hovering transparent cutouts. |
| UI-13 | `#collection` | Toolbar responsiveness | At `<= 1199px`, category tabs switch into a single-row horizontally scrollable strip (no awkward mid-tab wrapping) with full-width search + sort controls below. |
| UI-14 | `#silhouettes` | Studio study image | `editorial-studio-campaign.jpg` displays at exact `4:3` (`1200×896`) aspect ratio matching its source without squishing or stretching. |

---

## 4. Functional & UX Scenarios

### 4.1 Announcement Bar
1. **Auto-rotation:** Wait ~5 seconds -> announcement text advances through all 3 seasonal messages automatically.
2. **Manual nav & pause:** Click `<` / `>` chevrons -> cycles backward/forward and resets timer; hover bar -> auto-rotation pauses.
3. **Dismiss (`×`):** Click `×` -> bar disappears (`hidden`) and `#runway` immediately recalculates its frame height (`_measure()`) to fill the freed vertical space with no jump or gap.

### 4.2 Runway Gender Switcher (`Women` / `Men`)
1. **Default state:** Fresh session (`localStorage` empty) opens on **Women** (`6` looks).
2. **Switch in top header:** Click `Men` -> `aria-checked="true"` updates immediately, runway rebuilds 6 Men's looks (`The City Edit` through `Monochrome Edit`), stage resets cleanly to Look 01, `aria-live` announces switch, and right panel updates SKUs, piece count, and bundle savings.
3. **Keyboard navigation:** Focus `Women` button and press `ArrowRight` / `ArrowLeft` -> toggles selection & moves focus between radio buttons.
4. **Persistence:** Reload page -> previously chosen gender (`runway-gender-v1`) remains selected.
5. **Cross-section jump:** Click `Try Women's Runway` / `Shop Men's Runway` in `#lookbook` or footer -> switches runway gender and smoothly scrolls back to `#runway`.

### 4.3 Runway Carousel, Pins & Lightbox Zoom
1. **Carousel controls:** Test next/prev arrows, tick buttons (`01–06`), mouse drag / touch swipe horizontally across stage, horizontal trackpad wheel, and stage `ArrowLeft` / `ArrowRight` keys. Click side background model to jump directly to that look.
2. **Autoplay:** Toggle play/pause icon -> pauses when hovering `.rw__panel` or opening zoom/picker; stops auto-advancing once user engages directly.
3. **Pin-to-card sync:**
   - Desktop: hover any card in `.rw__items` -> adds `.is-hot` underline accent on card.
   - Click active front model (cursor shows `VIEW`) -> opens `.rw__lb` full-screen lightbox showing animated bottom-to-top numbered pins (`1..4`).
   - Hover/tap a pin in lightbox -> tooltip label (`01 · Espresso Leather Loafers`) appears and reveals/highlights corresponding card. Press `Escape`, click backdrop, or click close `×` -> closes lightbox and returns focus.

### 4.4 Inline / Sheet Size Picker & Bundle Purchase
1. **Desktop inline picker:** Click `+` beside a runway piece -> inline size pills + `Size guide` link expand smoothly inside `.rw__items`; `.rw__items` scrolls cleanly without pushing `.rw__bundle` outside the panel.
2. **Mobile bottom sheet:** On `<= 749px`, tap `+` -> `.rw-sheet-host` opens fixed bottom sheet with drag handle, thumbnail, pills, `Add to bag`, and dark scrim (`Escape` or scrim click restores focus cleanly).
3. **Single item add:** Pick a size pill and click `Add to bag` -> card morphs to checkmark state, header & drawer bag counts increment, toast `#bag-status` shows `"Piece added to your styling bag"`.
4. **Add All Look (1-click 10% bundle):** Click `Add all X pieces to bag` on a fresh look -> immediately adds all pre-selected sizes in 1 click without opening inline pickers and switches CTA to `Complete Look in Bag ✓` (and falls back cleanly to `"Pick a size for: ..."` only if a variant is sold out/unselected).

### 4.5 Slide-out Bag & Saved Wishlist Drawer (`#bag-dialog`)
1. **Open & containment:** Click header bag icon -> drawer slides in from right (`inset: 0 0 0 auto`), focus moves cleanly inside drawer (`#close-bag`), backdrop blurs behind it, body (`#bag-items` + upsells) scrolls independently while tabs header and `#bag-drawer-foot` stay pinned inside the drawer with crisp `1px solid #E5DFD7` dividers.
2. **10% Full-Look Discount & Deduplicated Colorways:** Adding all pieces of a look (e.g., Women Look 01) deducts 10% (`$733.00 -> $659.70`, showing `10% Bundle −$73.30 · Subtotal $659.70`) and applies the discounted subtotal to the `$250` free-shipping progress bar. Adding the same SKU + default colorway from Runway vs Collection merges into a single row (`Quantity 2`) rather than creating duplicate rows.
3. **Free shipping bar (`$250` threshold):**
   - Empty / `< $250`: displays exact remaining amount (`Add $X.XX more for complimentary express shipping`) and proportional progress width.
   - `>= $250`: bar turns `#181615` (`is-unlocked`) and copy reads `"Complimentary express shipping unlocked on your edit."`
4. **Quantity, Removal & Bidirectional Runway Sync:** Increment (`+`, capped at `20`), decrement (`−`, removes line at `0`), click `×`, or click `Clear bag` -> subtotal, bag counter, and shipping bar update live **and** any matching runway cards revert from `.is-added` / `is-complete` back to `+` / `Add all X pieces to bag`.
5. **Upsells (`Pair With Your Edit`):** Shows up to 3 accessories not currently in bag; clicking `Add` appends item immediately and hides that upsell row (when all 4 upsell IDs are in bag, section hides).
6. **Shortlist actions:**
   - `Download outfit shortlist` downloads `runway-outfit-shortlist.txt` containing item names, selected colorway, size, quantity, bundle savings, and URLs.
   - `Copy shortlist` copies text and briefly reads `Copied ✓`.
   - `Clear bag` empties bag and disables action buttons.
7. **Saved Tab:** Switch to `Saved (N)` -> displays bookmarked pieces with size selector, `Move to bag`, `Quick View`, and `×` unsave.
8. **Reload persistence:** Refresh browser -> both bag items (`runway-styling-bag-v3`) and saved wishlist (`runway-wishlist-v1`) restore accurately, and runway items in bag stay marked added.

### 4.6 Editorial Lookbook Hotspots (`#lookbook`)
1. Click hotspot dot (`1..5`) on either Travertine campaign photo -> `.lb-popover` appears inside bottom of frame with correctly framed piece image, name, brand, price, `Quick View`, `Add to bag`, and close `×` button.
2. Click `Add to bag` inside popover -> adds default available size, updates button to `Added ✓`, increments bag count, triggers toast.
3. Click `Quick View` inside popover -> closes popover and opens `#quick-view-dialog` for that exact SKU.
4. Click `×` inside popover, click outside, or press `Escape` -> dismisses popover and sets `aria-expanded="false"` on trigger dot.

### 4.7 Archive Collection Filtering, Swatches & Search (`#collection`)
1. **Gender pills:** Toggle `All Editions` (27 pieces), `Women` (14 pieces), `Men` (13 pieces) -> piece count updates (`27 pieces` / `14 pieces` / `13 pieces`).
2. **Category tabs:** Switch `All`, `Footwear`, `Trousers, Skirts & Denim`, `Tees, Knits & Tailoring`, `Bags & Headwear` -> grid updates accurately.
3. **Saved filter:** Bookmark 2 pieces with heart button, click `Saved (2)` -> shows only saved items matching active gender/category/search; un-hearting an item while `Saved` filter is active removes it live from the grid.
4. **Search & clear:** Type `"loafers"` or `"selvedge"` -> filters live, clear `×` button appears; clicking `×` clears query and restores focus to input.
5. **Zero-results recovery:** Search `"zzzz"` -> shows empty box with `Reset filters` button; clicking resets gender, saved-only, search, sort, and tab back to defaults.
6. **Sort dropdown:** Test `Featured`, `Layer Order (01–05)`, `Price: Low to High`, `Price: High to Low`.
7. **Colorway swatches:** Click a secondary swatch circle on any card -> active ring moves, colorway text updates, card image swaps (using correct cutout/flatlay/model framing), and clicking `Add to bag` or `Quick View` preserves the chosen colorway in bag line-item metadata (`Item · Size X · Colorway`).

### 4.8 Quick View Modal (`#quick-view-dialog`)
1. Open from any collection card (`Quick View`), lookbook popover, or wishlist row.
2. Verify `close` `×` button sits clear of title/brand text with no overlap (`padding-right: 56px`).
3. Switch thumbnail angles, switch colorway swatch, switch size pill (confirm disabled state if any variant `a === false`), click `Size Guide` (closes Quick View cleanly and opens matching Women/Men tab in `#size-guide-dialog`), toggle wishlist heart, click `Add to Bag` -> confirm `Added to Bag ✓` feedback and bag counter update.

### 4.9 Size Guide Modal (`#size-guide-dialog`)
1. Open from card `Size Guide`, picker `Size guide`, Five-Layer `Sizing`/`Waist guide`, or footer `Size Conversion Charts`.
2. Switch across all 6 tabs (`Women Footwear`, `Women Bottoms`, `Women Apparel`, `Men Footwear`, `Men Bottoms`, `Men Apparel`) -> confirm table scrolls horizontally on narrow mobile screens without breaking dialog bounds.

### 4.10 Atelier Dispatch Newsletter (`#atelier`)
1. Submit empty or invalid email (`"bad-email"`) -> inline error `"Please enter a valid email address for the Atelier Dispatch."` appears in `.is-error` color and focuses input.
2. Submit valid email (`"stylist@studio.com"`) -> confirmation message appears and form resets.

---

## 5. Accessibility, Reduced Motion & Console Hygiene

| ID | Check | Pass Criteria |
|---|---|---|
| A11Y-01 | Keyboard-only navigation | Can tab through header switcher, nav, carousel controls, hero zoom, pins, lookbook hotspots, collection filters, cards, modals, and footer without keyboard traps. |
| A11Y-02 | Dialog focus return | Closing Quick View or Size Guide restores focus to the exact button that opened it (verify `lastTrigger`). |
| A11Y-03 | Reduced motion | Enable `prefers-reduced-motion: reduce` in DevTools -> marquee stops animating, carousel transitions snap cleanly without dizzying motion, bag drawer opens without slide animation, intro elements render at `opacity: 1`. |
| A11Y-04 | DevTools Console & Network | Zero uncaught console errors, zero `NaN`/`undefined` prices, and zero failed `404`/`500` image or module requests across a full navigation pass. |

---

## 6. QA Sign-off Sheet

| Section | Tested Viewports | Status (Pass/Fail) | Notes / Defects Found |
|---|---|---|---|
| 1. Automated CLI & CSS Audit | Node / CLI | | |
| 2. Express Server & Assets | `localhost:3000` | | |
| 3. UI & Headroom Framing | Desktop / Tablet / Mobile | | |
| 4. Runway, Bag, Quick View, Lookbook & Filters UX | Desktop & Mobile | | |
| 5. Accessibility & Reduced Motion | Keyboard + DevTools | | |
