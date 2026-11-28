# Fashion Atelier Theme — Audit & Recommended Fixes

**Site audited:** https://fashion-1.ai.studio/  
**Date:** 27 November 2026 (initial) · Updated 28 November 2026  
**Status:** Early prototype / visual demo  
**Goal:** Convert into a production-ready, sellable Shopify theme  
**Updated by:** Independent senior designer audit + comparison pass

---

## 1. Executive Summary

The current build has a strong visual direction and an original “Try the Look” concept. The photography treatment, typography, spacing, and overall editorial aesthetic are already competitive with high-end fashion themes.

However, the site is still a **single-page visual prototype**, not a functional Shopify theme. Critical commerce features (product pages, cart, collections, navigation structure, filtering) are missing or incomplete. Until these are built, the theme cannot be listed on marketplaces or sold as a ready-to-use product.

---

## 2. What Is Already Strong

| Area | Assessment |
|------|------------|
| Visual direction | Excellent. Clean, high-end, editorial. |
| Typography & hierarchy | Strong. Clear distinction between display and body text. |
| Product photography presentation | High quality. Soft lighting and consistent treatment. |
| “Try the Look” concept | Original and commercially interesting. |
| Desktop layout rhythm | Good use of white space and model staging. |
| Brand voice in copy | Consistent and premium. |

These strengths should be preserved. The remaining work is primarily structural and functional.

---

## 3. Critical Problems Found

### 3.1 No Real Product Detail Pages (PDP)

**Problem**  
All products live only as cards on the long homepage. There is no individual product page. Clicking a product or “Add to bag” does not navigate anywhere meaningful.

**Impact**  
This is the single biggest blocker. A Shopify theme must provide proper product templates.

**Suggested Fix**
- Create a full `product.json` template (or `product.liquid` + sections).
- Include: large image gallery, variant selectors, size guide, add-to-cart, complete-the-look recommendations, description, and related products.
- Make every product card and “In this look” item link to its PDP.
- Support multiple media types (images + optional video).

---

### 3.2 Cart Is Non-Functional

**Problem**  
The bag icon remains at “0”. “Add to bag” and “Add all X pieces to bag” buttons do not update the cart or open a cart drawer.

**Impact**  
Without a working cart, the theme cannot demonstrate real commerce behaviour.

**Suggested Fix**
- Implement Shopify’s AJAX cart (or Cart API).
- Add a slide-out cart drawer.
- Support adding single items and full “look” bundles.
- Show quantity, line-item discounts, and a clear checkout button.
- Persist cart state across page loads.

---

### 3.3 Navigation Is Decorative Only

**Problem**  
Menu items (Runway, Lookbook, Collection, Layering, Atelier) are simple anchor links on the same page. There is no multi-page architecture.

**Impact**  
A real Shopify store needs distinct templates for collections, pages, blog, search, etc.

**Suggested Fix**
- Convert the current sections into proper Shopify templates and collection pages.
- Create:
  - Homepage (`index.json`)
  - Collection template(s)
  - Product template
  - Page template (for Lookbook, Atelier story, etc.)
  - Search results template
- Keep the current visual language while giving each section a real URL and template.

---

### 3.4 Women / Men Toggle Is Partially Functional

**Problem**  
The header WOMEN / MEN toggle successfully switches the “Try the Look” runway carousel and updates the sidebar products. The archive collection grid also filters correctly when the MEN / WOMEN tabs are used. However, the overall experience still feels fragmented: state does not always persist cleanly across sections, deep links are absent, and some product cards retain mixed gender labelling or incomplete variant data after the switch.

**Impact**  
Gender or category filtering is expected in fashion themes. Incomplete persistence and data hygiene create a prototype feel.

**Suggested Fix**
- Treat Women and Men as true Shopify collections (or use collection filters + metafields).
- Persist active gender in URL (`?gender=men`) and local state so refresh / deep links work.
- Ensure every product has clean gender tagging and that variant media is correctly associated.
- Make the active state visually stronger and consistent across header, grid, and lookbook.

---

### 3.5 Missing Core Shopify Theme Requirements

| Feature | Current State | Required Action |
|---------|---------------|-----------------|
| Collection pages | Missing | Build at least one flexible collection template |
| Search | Missing | Add predictive search + results page |
| Customer accounts | Missing | Support login / register / account pages |
| Size guide | Partially present | Make it a reusable modal or page accessible from every product |
| Wishlist | Icon only | Either remove or implement with localStorage / customer metafields |
| Quick view | Missing | Optional but recommended for fashion themes |
| Variant selection | Incomplete | Full option support (size, colour, etc.) with inventory awareness |
| SEO structure | Weak | Proper title tags, meta descriptions, structured data |

---

### 3.6 Mobile Experience Needs Refinement

**Problem**  
The mobile version of “Try the Look” is acceptable, but the product grid and lower sections feel cramped. Sticky behaviour and spacing are less polished than desktop.

**Suggested Fix**
- Audit every section at 375px, 390px, and 430px widths.
- Improve spacing, font sizes, and touch targets on product cards.
- Ensure the cart drawer and any modals work well on small screens.
- Test the multi-model carousel and pin interactions on touch devices.

---

### 3.7 “Try the Look” Interactivity Is Still Shallow

**Problem**  
The promise “Tap a pin to inspect any layer” is only partially delivered. Pins open quick-view style cards on mobile and highlight items, but the experience remains mostly visual rather than truly interactive. There is no deep product exploration, no size/colour selection inside the look, and no persistent state for a user’s edit.

**Suggested Fix**
- Make each numbered pin open a clear product preview (image, title, price, size selector, quick add).
- Allow users to cycle through looks smoothly with proper loading states and keyboard support.
- Support deep-linking to a specific look (e.g. `?look=03` or `/looks/gallery-drape`).
- Ensure the “Full Look Edit” pricing and discount calculation is accurate and updates live when pieces are added/removed.
- Add “Save this look” / “Share look” actions.

---

### 3.8 Footer and Supporting Content Are Thin

**Problem**  
The footer exists but feels like placeholder content. There are no real About, Contact, Shipping, Returns, or Size Guide pages.

**Suggested Fix**
- Expand the footer with working links.
- Create at least:
  - About / Atelier story page
  - Size Guide page or modal
  - Shipping & Returns page
  - Contact page
- Make the newsletter form functional (Klaviyo, Shopify Email, or similar).

---

## 4. Recommended Development Priority

*(See Section 9 for the fully updated priority list that includes the 3D Fitting Room and media mapping fixes.)*

| Priority | Item | Reason |
|----------|------|--------|
| P0 | Product detail pages + correct variant media | Theme is unusable without them; colour switching currently broken |
| P0 | Working cart + add-to-cart | Core commerce requirement |
| P1 | Collection / archive pages | Needed for real navigation |
| P1 | Proper Women / Men filtering + URL state | Expected in fashion themes |
| P1.5 | Atelier Fitting Room (3D) | Signature differentiator |
| P2 | Mobile refinement | Affects conversion and reviews |
| P2 | Deeper “Try the Look” interaction | Differentiator of this theme |
| P3 | Search, accounts, wishlist, quick view | Completeness for marketplace listing |
| P3 | Supporting pages + footer | Trust and professionalism |

---

## 5. Suggested Technical Structure (Shopify Online Store 2.0)

```
├── layout/
│   └── theme.liquid
├── templates/
│   ├── index.json
│   ├── product.json
│   ├── collection.json
│   ├── page.json
│   ├── search.json
│   └── cart.json
├── sections/
│   ├── header.liquid
│   ├── footer.liquid
│   ├── try-the-look.liquid          ← main interactive experience
│   ├── lookbook-grid.liquid
│   ├── collection-product-grid.liquid
│   ├── product-main.liquid
│   ├── complete-the-look.liquid
│   └── ...
├── snippets/
│   ├── product-card.liquid
│   ├── cart-drawer.liquid
│   ├── size-guide.liquid
│   └── ...
└── assets/
    ├── theme.css
    ├── theme.js
    └── ...
```

---

## 6. Definition of “Ready to Sell”

The theme can be considered ready for marketplace listing or direct sale when:

- [ ] Product pages are fully functional with correct variant → media mapping
- [ ] Cart and checkout flow work (single items + full-look bundles)
- [ ] At least one collection template exists and is flexible
- [ ] Women / Men (or equivalent) filtering works and persists
- [ ] Mobile experience is polished
- [ ] “Try the Look” interaction is reliable and delightful
- [ ] Atelier Fitting Room (3D) is present at least for hero looks (strong differentiator)
- [ ] Theme passes Shopify Theme Store performance and accessibility checks (or is close)
- [ ] Documentation and setup guide exist

---

## 7. Additional Findings from Independent Audit (28 Nov 2026)

### 7.1 Variant Media Mapping Is Incomplete / Incorrect

**Problem**  
Colour / pattern swatches on product cards frequently fail to update the displayed image correctly. Concrete example observed: selecting an alternate colourway on a khaki / tailored trouser card can surface an unrelated shoe or footwear image. This is almost certainly caused by incomplete or incorrectly associated media assets on the product variants (or by the current prototype using a flat image list instead of proper Shopify variant media).

**Impact**  
Destroys trust. Users cannot reliably preview colourways. This is a hard blocker for any fashion theme that claims multi-colour support.

**Suggested Fix**
- Move to proper Shopify product + variant structure where each variant owns its own media array.
- Ensure every colour / pattern option has at least one dedicated image (front + detail preferred).
- On the product card, bind the swatch click to the correct variant media and update the primary image instantly.
- For products with complex patterns (prints, textures, multi-tone), use high-quality alternate images and, where possible, fabric close-ups.
- Add a fallback: if a variant has no media, show the product’s primary image with a subtle “colour approximation” label rather than a wrong product.

### 7.2 Product Data Hygiene Issues

**Problem**  
Some product titles, vendor labels, and prices appear inconsistent or placeholder-like (e.g. mixed “ATELIER”, “NIKE”, “NIKEY | PASSWORD” strings in the Men’s runway). Size selectors default to the same value across unrelated products. Wishlist hearts and “Saved (0)” exist but do nothing meaningful.

**Suggested Fix**
- Clean all product data before building templates. Use consistent naming, correct vendors, and proper option names (Size, Colour, etc.).
- Implement real wishlist with localStorage (guest) + customer metafields (logged-in).
- Make size selectors context-aware (waist for trousers, standard sizing for tops, shoe sizes for footwear).

### 7.3 Cart Drawer Exists but Is Empty / Non-Persistent

**Observation**  
Clicking “Add all X pieces to bag” opens a slide-out drawer titled “Your Bag (0)” / “Your Styling Edit”. The drawer UI is partially built (shipping threshold messaging, shortlist language, download/copy actions) but never receives line items. The header bag count remains 0.

This confirms the earlier finding that the commerce loop is not wired.

### 7.4 Mobile Experience

**Observation**  
On mobile the pin → quick-view pattern works and feels more useful than on desktop. Product cards stack cleanly, but spacing can still feel tight in the lower archive grid. Sticky header and announcement bar behaviour should be re-tested at 375 / 390 / 430 px.

---

## 8. Strategic Recommendation: Immersive 3D Changing Room (“Atelier Fitting Room”)

As a senior UI/UX designer with extensive fashion-commerce experience, the single biggest opportunity to elevate this theme beyond competitors is a true immersive virtual try-on experience.

### Concept Name
**Atelier Fitting Room** (or **Private Fitting** / **Runway Mirror**)

### Core Experience
- Full 3D avatar / mannequin that the user can rotate, zoom, and view in 360°.
- User can load any “Try the Look” outfit or individual pieces onto the 3D model in real time.
- Support for body shape / height / proportion sliders (or simple preset body types) so the fit visualisation is personalised.
- Layer-by-layer control: toggle outerwear, base layers, trousers, footwear independently and see how silhouettes interact.
- Lighting and environment presets (studio, natural window light, evening) to match the editorial photography language of the site.
- “Capture Look” → generate a shareable image or short video of the styled 3D model.
- Seamless hand-off: from any product card or pin, “View in Fitting Room” opens the 3D experience with that piece pre-loaded.

### Technical Approach (Realistic for Shopify Theme)
- Use a lightweight WebGL / Three.js or Babylon.js based viewer (or a commercial virtual try-on SDK that supports Shopify).
- 3D garments can start as high-quality 2D-to-3D projected garments or pre-authored GLB assets for hero products; expand over time.
- For the first version, focus on the 6–12 runway looks already in the theme so the experience feels complete rather than sparse.
- Progressive enhancement: if WebGL is unavailable, fall back to the current 2D pin + carousel experience.

### Why This Matters
Premium fashion brands and the best Shopify fashion themes are moving toward personalisation and immersion. A polished, branded 3D fitting room becomes the signature differentiator of this theme — the reason a merchant chooses Atelier over a generic high-end theme. It also justifies a higher price point and creates strong marketing assets (demo videos, “see it on you” campaigns).

### Implementation Priority
Treat the 3D Fitting Room as a **P1.5** feature: after the core commerce loop (PDP + cart + collections) is solid, but before secondary features such as wishlist and accounts. It should be designed as a reusable section + app-block so merchants can place it on the homepage, product pages, or a dedicated “Fitting Room” page.

---

## 9. Updated Priority List

| Priority | Item | Reason |
|----------|------|--------|
| P0 | Product detail pages with correct variant media | Theme is unusable without them; colour switching must work |
| P0 | Working cart + add-to-cart (single + full look) | Core commerce requirement |
| P1 | Collection / archive pages + clean filtering | Needed for real navigation |
| P1 | Proper Women / Men (or gender) architecture + URL state | Expected in fashion themes |
| P1.5 | Atelier Fitting Room (3D immersive try-on) | Signature differentiator |
| P2 | Mobile refinement + touch polish | Affects conversion and reviews |
| P2 | Deeper “Try the Look” interaction + deep links | Differentiator of this theme |
| P3 | Search, accounts, wishlist, quick view | Completeness for marketplace listing |
| P3 | Supporting pages + functional footer + newsletter | Trust and professionalism |

---

## 10. Final Notes

The visual foundation remains excellent and competitive with premium fashion themes. The gap is still primarily functional and structural, with the added observation that **product variant media mapping is currently unreliable**.

Immediate next steps should be:

1. Establish real Shopify Online Store 2.0 architecture (templates, sections, snippets).
2. Build functional PDPs with correct variant → media binding.
3. Wire the cart and “Add all pieces” flow.
4. Clean product data and gender tagging.
5. Then invest in the Atelier Fitting Room experience as the theme’s signature feature.

A beautiful but non-functional demo will struggle in the market. A fully working theme with a memorable 3D fitting experience will sell.
