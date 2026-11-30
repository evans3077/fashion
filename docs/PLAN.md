# Runway Atelier — Phased Implementation Plan

Source Critique: `docs/fashion-2-theme-critique.md`  
Status Legend: `- [ ]` Pending · `- [x]` Completed

---

## Phase 1 (P0) — Accessibility, Data Hygiene, Mobile Foundations & Performance

- [x] **1.1 Accessibility: Meaningful `alt` Text Across Images**
  - Audit and populate descriptive `alt` text on `.rw__picker-thumb` thumbnails inside runway item pickers (`public/runway.js`).
  - Eliminate empty `alt=""` on Lookbook popover product images (`.lb-popover img`) and Quick View preview state (`#qv-main-img`), while marking purely decorative hover/duplicate thumbnails cleanly so 0 product/model images lack meaningful `alt` text.
  - Ensure all Search, PDP, Wishlist, and Upsell images have accurate descriptive `alt` strings (`item.name` / `look.name` context).

- [x] **1.2 Accessibility: Headings, ARIA States, Keyboard Focus & Reduced Motion**
  - Eliminate empty headings detected in the live DOM (`.lb-pop-copy h4` -> non-empty or semantic `<p class="lb-pop-title">`, `#qv-title` non-empty fallback when closed).
  - Verify heading outline hierarchy (`h1` -> `h2` -> `h3` -> `h4`) without skipped or empty nodes.
  - Ensure runway pins (`.rw__pin`), lookbook hotspots (`.lb-hotspot`), announcement controls, and carousel buttons expose explicit `aria-pressed` / `aria-expanded` / `aria-current` states and crisp `:focus-visible` rings.
  - Add announcement bar auto-rotation pause on focus (`focusin`) and an explicit pause/play or accessible manual step control, plus full `prefers-reduced-motion` support across announcement bar, marquee, runway autoplay, and CSS transitions.

- [x] **1.3 Data Hygiene: Remove Variant JSON Strings from DOM Text Nodes**
  - Remove `<script type="application/json" data-rw-variants>` injection inside `.rw__item` cards in `public/runway.js`.
  - Resolve variant arrays directly from structured JS catalog state (`ITEM_BY_ID` / `WeakMap` lookup) inside `_updatePicker()` and `_pickAdd()`, guaranteeing zero JSON strings leak into DOM text walkers or screen readers.

- [x] **1.4 Mobile Header, Announcement Bar & Touch-Target Refinements**
  - Streamline the mobile top bar (`<= 749px`) with a clean mobile navigation drawer / priority menu toggle (`Menu`) so "Runway / Lookbook / Collection / Style Guide / Size Guide" remain legible (`>= 12px`) and tappable without crowding or clipping.
  - Ensure all mobile header interactive controls (`#open-search`, `#open-bag`, mobile menu button, gender toggle) meet comfortable touch-target minimums (`>= 40x40px` / `44x44px` hit areas) and fix mobile horizontal overflow (`scrollWidth <= innerWidth` at `390px`).
  - Expand runway `.rw__pin` and lookbook `.lb-hotspot` hit areas (`>= 44x44px` transparent tap target via pseudo-element or padding) while keeping the visual numbered pin crisp.
  - Make mobile announcement copy fit cleanly without awkward mid-word overflow or clipping.

- [x] **1.5 Performance Foundations: LCP Priority & CLS Stability**
  - Prioritize the active initial LCP hero image (`fetchpriority="high"`, `decoding="sync"` on active look `idx === 0`, responsive preload aligned with default edition) and defer below-the-fold images cleanly with `loading="lazy"`.
  - Reserve intrinsic image dimensions / `aspect-ratio` containers (`rw__figure`, `lb-frame`, `sf-card-media`, `bag-row img`) to eliminate cumulative layout shift.
  - Ensure `package.json` `lint` covers `public/runway-layout.js` cleanly alongside existing modules.

---

## Phase 2 (P1) — Conversion, Runway Flow, Collection Cards & Bag Drawer

- [x] **2.1 Stronger Runway Pin-to-Sidebar Feedback**
  - Highlight and scroll the matching sidebar row into view when tapping a runway pin (`.rw__pin` / lightbox pin) with clear visual border/underline accent + optional compact inline detail state.
  - Add a subtle dismissible "Tap any pin to inspect layer" hint on first visit and strengthen carousel arrow / autoplay affordances.

- [x] **2.2 Size Selection Integrated into the Runway Look Flow**
  - Surface selected sizes per piece inline inside the "In this look" sidebar and add an "Edit sizes" / per-piece size summary directly before "Add all X pieces to bag".
  - Display model fit context ("Model wears M / EU 42") and sync selected runway sizes cleanly to the cart.

- [x] **2.3 Compact Collection Cards, Clear Detail Path & Active Edition Indicator**
  - Compact collection grid cards (`image + swatches + title + price + wishlist + prominent Quick View`), with size selection revealed cleanly on focus/disclosure or inside Quick View / PDP.
  - Make product card images primary links (`<a href="/products/...">`) to the Product Detail Page alongside prominent Quick View actions.
  - Add a persistent "Showing: All Editions / Women / Men" indicator synchronized with the collection gender filter and header toggle.
  - Replace arbitrary default shoe size pre-selection (`Shoe size 36`) with an explicit prompt or smart midpoint indicator so shoppers intentionally confirm size before adding.

- [x] **2.4 Bag Drawer: Inline Size Switcher, Empty-Bag Education & Discount Hardening**
  - Add an inline size `<select>` directly on each bag line item (`StylingBag`) allowing instant variant swaps without leaving the drawer.
  - Upgrade the empty-bag state with clear Full Look Edit value education (10% automatic savings on complete runway looks) and a "Browse Runway Looks" CTA button.
  - Audit and unit-test `computeCartSummary` Full Look 10% discount math across partial removals, multiple look sets, and mixed quantities.

---

## Phase 3 (P2) — Neutral Brand Identity, Modular Theme Presets & Navigation Polish

- [x] **3.1 Neutral / Original House Brand Identity**
  - Replace third-party brand references (`Nike`, `nike-logo.svg`, `Air Jordan`) across `public/index.html`, `public/catalog.js`, and tests with an original inline SVG emblem and neutral house brand copy (`Maison Atelier` / `Atelier Archive`).

- [x] **3.2 Modular Theme & Look Configuration + Curated Presets**
  - Extract a declarative theme preset schema (`public/theme-presets.js`) supporting configurable palette, typography, look definitions, announcement copy, and Full Look discount percentage across distinct brand presets (e.g., *Quiet Luxury*, *Soft Minimal*, *Noir Architectural*).
  - Expose clean preset switching for theme demonstration & merchant configuration parity.

- [x] **3.3 Navigation Deduplication & Hierarchy Polish**
  - Remove duplicate "Atelier" navigation item by renaming the secondary `/pages/about` link to `Our Craft` / `About` while keeping the brand wordmark linked cleanly to `/`.
  - Add subtle social proof / garment fabric & fit provenance notes on PDP and look panels.

- [x] **3.4 Synchronized Size Guide Triggers**
  - Keep Size Guide triggers across the desktop/mobile header, Style Guide section, Quick View, PDP, and inline runway pickers opening directly to the contextually active gender (`women-*` vs `men`) and garment category.
