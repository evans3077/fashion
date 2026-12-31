import {
  ALL_COLLECTION_ITEMS,
  CATALOG_DATA,
  getProductById,
  getLookSlug,
  computeLookBundlePricing,
} from './catalog.js';
import { createRouter, formatLookParam } from './router.js';
import { formatDiscountPercent } from './theme-presets.js';
import {
  searchAtelierCatalog,
  getRelatedLooksForProduct,
  getComplementaryProducts,
} from './search.js';

(() => {
  'use strict';

  const ORDER_NAMES = {
    1: '01 · Footwear',
    2: '02 · Trousers, Skirts & Denim',
    3: '03 · Base Layers & Tees',
    4: '04 · Outerwear & Knitwear',
    5: '05 · Bags & Headwear',
  };

  const PAGE_COPY = {
    about: {
      eyebrow: 'Maison Philosophy · Season 26',
      title: 'Atelier Craft & The Five-Layer System',
      lead: 'Engineered from pavement to crown for architectural proportion, enduring natural fibers, and seamless day-to-evening modularity.',
      sections: [
        {
          heading: 'Grounded Bottom-to-Top Architecture',
          body: 'Every Women’s and Men’s runway silhouette inside our archive begins at Layer 01 (Footwear Foundation) before establishing trouser drape at Layer 02, breathable base jersey or 2x2 cotton rib at Layer 03, structured tailoring or knitwear at Layer 04, and leather carry or headwear at Layer 05.',
        },
        {
          heading: 'Material Provenance',
          body: 'Our capsules pair Biella spun 12-gauge Italian merino, Inner Mongolian cashmere blends, shuttle-loom 14oz organic Japanese indigo selvedge, 22-momme silk crepe-back satin, and vegetable-tanned Italian calfskin.',
        },
        {
          heading: 'Digital Atelier & Fit Transparency',
          body: 'Every silhouette publishes honest tonal colorway notes, regional EU/US/UK/CM conversion charts, and proportion notes so clients order with complete confidence.',
        },
      ],
    },
    shipping: {
      eyebrow: 'Client Care & Logistics',
      title: 'Complimentary Express Shipping & Returns',
      lead: 'Dispatched daily from our New York and Milan fulfillment studios with carbon-neutral courier service.',
      sections: [
        {
          heading: 'Express Delivery Thresholds',
          body: 'Orders of $250 USD or more qualify automatically for complimentary 2–3 business day express delivery. Orders under $250 ship at a flat $18 express courier rate with real-time tracking.',
        },
        {
          heading: 'Full Look Edit (10% Savings)',
          body: 'When every numbered layer of any Women’s or Men’s Runway Look is placed in your Styling Bag, an automatic 10% Full Look Edit bundle reduction applies directly at checkout.',
        },
        {
          heading: '30-Day Complimentary Returns & Fit Exchanges',
          body: 'Unworn pieces with original Atelier garment tags may be returned or exchanged for another size within 30 days using the prepaid courier label enclosed in your garment parcel.',
        },
      ],
    },
    contact: {
      eyebrow: 'Private Client Services',
      title: 'Atelier Concierge & Appointments',
      lead: 'Book a private fitting, request fabric swatches, or consult with our styling specialists on sizing across Women’s and Men’s capsules.',
      sections: [
        {
          heading: 'SoHo Flagship & Private Salon',
          body: '142 Mercer Street, Suite 4B, New York, NY 10012 · Monday–Saturday 10:00 AM – 7:00 PM EST · concierge@runway-atelier.studio',
        },
        {
          heading: 'Milan Design Archive',
          body: 'Via Solferino 18, 20121 Milano MI, Italy · By private appointment for seasonal lookbook pulls and made-to-order tailoring.',
        },
      ],
    },
  };

  function bridge() {
    return window.__atelierBridge || null;
  }

  function updateSeoMeta({ title, description, jsonLd = null }) {
    if (title) {
      document.title = title;
      const ogTitle = document.querySelector('meta[property="og:title"]');
      if (ogTitle) ogTitle.setAttribute('content', title);
    }
    if (description) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', description);
      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', description);
    }
    let ldEl = document.getElementById('pdp-jsonld');
    if (jsonLd) {
      if (!ldEl) {
        ldEl = document.createElement('script');
        ldEl.type = 'application/ld+json';
        ldEl.id = 'pdp-jsonld';
        document.head.appendChild(ldEl);
      }
      ldEl.textContent = JSON.stringify(jsonLd);
    } else if (ldEl) {
      ldEl.remove();
    }
  }

  const homeViewsEl = document.getElementById('home-views');
  const pdpViewEl = document.getElementById('pdp-view');
  const searchViewEl = document.getElementById('search-view');
  const infoPageViewEl = document.getElementById('info-page-view');
  const accountViewEl = document.getElementById('account-view');

  const searchDialog = document.getElementById('search-dialog');
  const openSearchBtn = document.getElementById('open-search');
  const closeSearchBtn = document.getElementById('close-search');
  const predictiveForm = document.getElementById('predictive-search-form');
  const predictiveInput = document.getElementById('predictive-search-input');
  const predictiveResultsEl = document.getElementById('predictive-search-results');

  let pdpUnsubWishlist = null;
  let suppressRunwaySync = false;

  function showOnlyContainer(targetEl) {
    [homeViewsEl, pdpViewEl, searchViewEl, infoPageViewEl, accountViewEl].forEach((el) => {
      if (!el) return;
      el.hidden = el !== targetEl;
    });
  }

  function updateActiveNavLink(viewName, pageId = '') {
    document.querySelectorAll('.site-header nav a[data-nav-view], .header-actions a[data-nav-view]').forEach((a) => {
      const target = a.dataset.navView;
      const active =
        (viewName === 'home' && target === 'home') ||
        (viewName === 'collection' && target === 'collection') ||
        (viewName === 'account' && target === 'account') ||
        (viewName === 'page' && pageId === 'about' && target === 'about');
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function formatPrice(val) {
    const b = bridge();
    return b && b.moneyFmt ? b.moneyFmt.format(val) : `$${Number(val).toFixed(2)}`;
  }

  // ---- Render Dedicated Product Detail Page (/products/:id) ----
  function renderProductView(route) {
    if (!pdpViewEl) return;
    if (pdpUnsubWishlist) {
      pdpUnsubWishlist();
      pdpUnsubWishlist = null;
    }

    const item = getProductById(route.productId);
    pdpViewEl.textContent = '';

    const container = document.createElement('div');
    container.className = 'sf-container sf-pdp-container';

    if (!item) {
      updateSeoMeta({
        title: 'Piece Not Found — Maison Atelier',
        description: 'Explore our full Women’s and Men’s runway archive.',
      });
      const notFound = document.createElement('div');
      notFound.className = 'sf-empty';
      notFound.innerHTML = '<h1>Piece Not Found</h1><p>This archival piece may have moved editions.</p>';
      const backLink = document.createElement('a');
      backLink.href = '/collections/all';
      backLink.dataset.spaLink = '';
      backLink.className = 'sf-reset-btn';
      backLink.textContent = 'Browse Archive Collection';
      notFound.appendChild(backLink);
      container.appendChild(notFound);
      pdpViewEl.appendChild(container);
      showOnlyContainer(pdpViewEl);
      return;
    }

    updateSeoMeta({
      title: `${item.name} — Maison Atelier`,
      description: `${item.type}. ${item.fabric || ''} Shop Women’s & Men’s capsule silhouettes at Maison Atelier.`.trim(),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: item.name,
        sku: item.sku || item.id,
        description: item.type || item.fabric,
        brand: { '@type': 'Brand', name: item.brand || 'Maison Atelier' },
        image: item.image,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'USD',
          price: item.price,
          availability: 'https://schema.org/InStock',
          url: `${window.location.origin}/products/${encodeURIComponent(item.id)}`,
        },
      },
    });

    const swatches = Array.isArray(item.swatches) ? item.swatches : [];
    let colorIdx = route.color
      ? Math.max(0, swatches.findIndex((s) => s.name.toLowerCase() === route.color.toLowerCase()))
      : 0;
    const availVariants = item.variants.filter((v) => v.a);
    const defaultVar = availVariants[Math.floor(availVariants.length / 2)] || availVariants[0] || item.variants[0];
    let selectedVariantId = defaultVar ? defaultVar.id : null;

    // Breadcrumb
    const crumbNav = document.createElement('nav');
    crumbNav.className = 'sf-breadcrumb';
    crumbNav.setAttribute('aria-label', 'Breadcrumb');
    const genderLabel = item.gender === 'women' ? 'Women' : 'Men';
    crumbNav.innerHTML = `
      <a href="/" data-spa-link>Maison Atelier</a>
      <span aria-hidden="true">/</span>
      <a href="/collections/${item.gender}" data-spa-link>${genderLabel}</a>
      <span aria-hidden="true">/</span>
      <a href="/collections/${item.gender}?filter=${encodeURIComponent(item.filterGroup || 'all')}" data-spa-link>${ORDER_NAMES[item.orderRank] || 'Archive'}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page"></span>
    `;
    crumbNav.lastElementChild.textContent = item.name;
    container.appendChild(crumbNav);

    // Split PDP layout
    const layout = document.createElement('div');
    layout.className = 'pdp-layout';

    // Gallery column
    const galleryCol = document.createElement('div');
    galleryCol.className = 'pdp-gallery';

    const mainFrame = document.createElement('div');
    mainFrame.className = 'pdp-main-frame';
    const mainImg = document.createElement('img');
    mainImg.id = 'pdp-main-img';
    mainImg.alt = item.name;
    mainImg.referrerPolicy = 'no-referrer';
    mainFrame.appendChild(mainImg);
    galleryCol.appendChild(mainFrame);

    const thumbsWrap = document.createElement('div');
    thumbsWrap.className = 'pdp-thumbs';
    galleryCol.appendChild(thumbsWrap);

    function setPdpMainImage(src, altText, filterCss = '') {
      mainImg.src = src;
      mainImg.alt = altText;
      mainImg.style.filter = filterCss || '';
      const b = bridge();
      if (b && typeof b.applyImgFramingClass === 'function') {
        b.applyImgFramingClass(mainImg, src);
      }
      thumbsWrap.querySelectorAll('.pdp-thumb-btn').forEach((btn) => {
        btn.classList.toggle(
          'is-active',
          btn.dataset.src === src && (btn.dataset.filter || '') === (filterCss || '')
        );
      });
    }

    const activeSwatch0 = swatches[colorIdx] || null;
    const primarySrc0 = (activeSwatch0 && activeSwatch0.image) || item.image;
    const primaryFilter0 = (activeSwatch0 && activeSwatch0.mediaFilter) || '';

    const mediaList = [{ src: primarySrc0, filter: primaryFilter0, label: 'Studio view' }];
    if (item.hoverImage && !mediaList.some((m) => m.src === item.hoverImage && !m.filter)) {
      mediaList.push({ src: item.hoverImage, filter: '', label: 'Lookbook styling' });
    }
    swatches.forEach((sw) => {
      if (sw.image && !mediaList.some((m) => m.src === sw.image && m.filter === (sw.mediaFilter || ''))) {
        mediaList.push({ src: sw.image, filter: sw.mediaFilter || '', label: sw.name });
      }
    });

    mediaList.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pdp-thumb-btn${idx === 0 ? ' is-active' : ''}`;
      btn.dataset.src = m.src;
      btn.dataset.filter = m.filter;
      btn.setAttribute('aria-label', `View ${item.name} — ${m.label}`);
      const im = document.createElement('img');
      im.src = m.src;
      im.alt = `${item.name} — ${m.label}`;
      im.setAttribute('aria-hidden', 'true');
      if (m.filter) im.style.filter = m.filter;
      const b = bridge();
      if (b && typeof b.applyImgFramingClass === 'function') b.applyImgFramingClass(im, m.src);
      im.referrerPolicy = 'no-referrer';
      btn.appendChild(im);
      btn.addEventListener('click', () => setPdpMainImage(m.src, `${item.name} — ${m.label}`, m.filter));
      thumbsWrap.appendChild(btn);
    });

    setPdpMainImage(primarySrc0, item.name, primaryFilter0);

    // Info column
    const infoCol = document.createElement('div');
    infoCol.className = 'pdp-info';

    const eyebrow = document.createElement('p');
    eyebrow.className = 'pdp-eyebrow';
    eyebrow.textContent = `${genderLabel}’s Atelier · ${item.brand || 'Atelier'} · ${item.sku || item.id}`;
    infoCol.appendChild(eyebrow);

    const h1 = document.createElement('h1');
    h1.id = 'pdp-title';
    h1.className = 'pdp-title';
    h1.textContent = item.name;
    infoCol.appendChild(h1);

    const priceEl = document.createElement('p');
    priceEl.className = 'pdp-price';
    priceEl.textContent = formatPrice(item.price);
    infoCol.appendChild(priceEl);

    const leadEl = document.createElement('p');
    leadEl.className = 'pdp-lead';
    leadEl.textContent = item.type || '';
    infoCol.appendChild(leadEl);

    // Colorways
    if (swatches.length > 0) {
      const swSection = document.createElement('div');
      swSection.className = 'pdp-block';
      const swHead = document.createElement('div');
      swHead.className = 'pdp-block-head';
      const swLbl = document.createElement('span');
      swLbl.className = 'pdp-label';
      swLbl.textContent = 'Colorway';
      const swVal = document.createElement('span');
      swVal.className = 'pdp-val';
      swVal.textContent = activeSwatch0 ? activeSwatch0.name : '';
      swHead.appendChild(swLbl);
      swHead.appendChild(swVal);
      swSection.appendChild(swHead);

      const swRow = document.createElement('div');
      swRow.className = 'pdp-swatches';
      const previewNote = document.createElement('p');
      previewNote.className = 'qv-swatch-note';
      previewNote.hidden = !(activeSwatch0 && activeSwatch0.isColorPreview);
      previewNote.textContent = activeSwatch0 && activeSwatch0.isColorPreview
        ? 'Tonal colorway preview calibrated on garment silhouette'
        : '';

      swatches.forEach((sw, idx) => {
        const sBtn = document.createElement('button');
        sBtn.type = 'button';
        sBtn.className = `sf-swatch-btn${idx === colorIdx ? ' is-active' : ''}`;
        sBtn.style.backgroundColor = sw.hex;
        sBtn.setAttribute('aria-label', `Select colorway ${sw.name}`);
        sBtn.setAttribute('aria-pressed', idx === colorIdx ? 'true' : 'false');
        sBtn.addEventListener('click', () => {
          colorIdx = idx;
          swVal.textContent = sw.name;
          previewNote.hidden = !sw.isColorPreview;
          previewNote.textContent = sw.isColorPreview
            ? 'Tonal colorway preview calibrated on garment silhouette'
            : '';
          swRow.querySelectorAll('.sf-swatch-btn').forEach((b, bi) => {
            b.classList.toggle('is-active', bi === idx);
            b.setAttribute('aria-pressed', bi === idx ? 'true' : 'false');
          });
          setPdpMainImage(sw.image || item.image, `${item.name} in ${sw.name}`, sw.mediaFilter || '');
        });
        swRow.appendChild(sBtn);
      });

      swSection.appendChild(swRow);
      swSection.appendChild(previewNote);
      infoCol.appendChild(swSection);
    }

    // Sizing
    const sizeBlock = document.createElement('div');
    sizeBlock.className = 'pdp-block';
    const sizeHead = document.createElement('div');
    sizeHead.className = 'pdp-block-head';
    const sizeLbl = document.createElement('span');
    sizeLbl.className = 'pdp-label';
    sizeLbl.textContent = item.optionLabel || 'Size';
    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.className = 'qv-guide-btn';
    guideBtn.textContent = 'Size Guide';
    guideBtn.addEventListener('click', () => {
      const b = bridge();
      if (b) b.openSizeGuide(item.sizeGuide || 'apparel', guideBtn);
    });
    sizeHead.appendChild(sizeLbl);
    sizeHead.appendChild(guideBtn);
    sizeBlock.appendChild(sizeHead);

    const sizesWrap = document.createElement('div');
    sizesWrap.className = 'qv-sizes';
    sizesWrap.id = 'pdp-sizes';
    item.variants.forEach((v) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `qv-size-pill${v.id === selectedVariantId ? ' is-active' : ''}`;
      pill.disabled = !v.a;
      pill.textContent = v.o.join(' / ');
      pill.setAttribute('aria-pressed', v.id === selectedVariantId ? 'true' : 'false');
      pill.addEventListener('click', () => {
        selectedVariantId = v.id;
        sizesWrap.querySelectorAll('.qv-size-pill').forEach((other) => {
          const on = other === pill;
          other.classList.toggle('is-active', on);
          other.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      });
      sizesWrap.appendChild(pill);
    });
    sizeBlock.appendChild(sizesWrap);
    infoCol.appendChild(sizeBlock);

    // Actions
    const actionsRow = document.createElement('div');
    actionsRow.className = 'pdp-actions';

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.id = 'pdp-add-btn';
    addBtn.className = 'qv-add-btn';
    addBtn.textContent = 'Add to Styling Bag';
    addBtn.disabled = !selectedVariantId;
    addBtn.addEventListener('click', () => {
      const b = bridge();
      if (!b || !Number.isSafeInteger(selectedVariantId)) return;
      const colorName = swatches[colorIdx] ? swatches[colorIdx].name : '';
      b.addToBag([{ id: selectedVariantId, quantity: 1, color: colorName }]);
      addBtn.textContent = 'Added to Bag ✓';
      window.setTimeout(() => {
        addBtn.textContent = 'Add to Styling Bag';
      }, 1500);
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'qv-save-btn';
    saveBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 20.4l-1.35-1.23C5.4 14.36 2 11.27 2 7.5 2 4.42 4.42 2 7.5 2c1.74 0 3.41.81 4.5 2.09C13.09 2.81 14.76 2 16.5 2 19.58 2 22 4.42 22 7.5c0 3.77-3.4 6.86-8.65 11.68L12 20.4z"/></svg>`;
    function syncPdpSave() {
      const b = bridge();
      const saved = Boolean(b && b.wishlist.has(item.id));
      saveBtn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      saveBtn.setAttribute('aria-label', saved ? `Remove ${item.name} from saved` : `Save ${item.name} to wishlist`);
    }
    syncPdpSave();
    saveBtn.addEventListener('click', () => {
      const b = bridge();
      if (!b) return;
      const added = b.wishlist.toggle(item.id);
      syncPdpSave();
      b.showToast(added ? 'Piece saved to wishlist' : 'Removed from saved');
    });
    if (bridge() && bridge().wishlist) {
      pdpUnsubWishlist = bridge().wishlist.onChange(syncPdpSave);
    }

    actionsRow.appendChild(addBtn);
    actionsRow.appendChild(saveBtn);
    infoCol.appendChild(actionsRow);

    // Details accordions
    const specsWrap = document.createElement('div');
    specsWrap.className = 'pdp-accordions';
    const specItems = [
      { title: 'Fabric & Construction', body: item.fabric || 'Atelier natural fiber construction.' },
      { title: 'Fit & Proportion Architecture', body: item.fitNote || 'Calibrated within our bottom-to-top Five-Layer System.' },
      { title: 'Care & Preservation', body: item.care || 'Follow garment care label.' },
    ];
    specItems.forEach((sp, si) => {
      const det = document.createElement('details');
      det.className = 'pdp-accordion';
      if (si === 0) det.open = true;
      const sum = document.createElement('summary');
      sum.textContent = sp.title;
      const bodyP = document.createElement('p');
      bodyP.textContent = sp.body;
      det.appendChild(sum);
      det.appendChild(bodyP);
      specsWrap.appendChild(det);
    });
    infoCol.appendChild(specsWrap);

    layout.appendChild(galleryCol);
    layout.appendChild(infoCol);
    container.appendChild(layout);

    // Complete the Look recommendations
    const relatedLooks = getRelatedLooksForProduct(item.id);
    const related = getComplementaryProducts(item.id);
    if (related.length > 0) {
      const recSec = document.createElement('div');
      recSec.className = 'pdp-recs';
      const recHead = document.createElement('div');
      recHead.className = 'pdp-recs-head';
      const recTitleWrap = document.createElement('div');
      const recEyebrow = document.createElement('span');
      recEyebrow.className = 'sf-eyebrow';
      recEyebrow.textContent = relatedLooks[0]
        ? `Featured in Look · ${relatedLooks[0].look.name}`
        : 'Architectural Pairing';
      const recH2 = document.createElement('h2');
      recH2.className = 'pdp-recs-title';
      recH2.textContent = 'Complete the Look';
      recTitleWrap.appendChild(recEyebrow);
      recTitleWrap.appendChild(recH2);
      recHead.appendChild(recTitleWrap);

      if (relatedLooks[0]) {
        const discountRate = bridge()?.getBundleDiscountRate?.() || 0.1;
        const pricing = computeLookBundlePricing(relatedLooks[0].look.products, ALL_COLLECTION_ITEMS, discountRate);
        const lookCtaWrap = document.createElement('div');
        lookCtaWrap.className = 'pdp-recs-look-actions';
        const openLookLink = document.createElement('a');
        openLookLink.className = 'sf-link-btn';
        openLookLink.href = `/looks/${relatedLooks[0].slug}`;
        openLookLink.dataset.spaLink = '';
        openLookLink.textContent = `Open ${relatedLooks[0].look.name} (${formatPrice(pricing.bundleTotal)} · ${formatDiscountPercent(discountRate)} Bundle)`;
        lookCtaWrap.appendChild(openLookLink);
        recHead.appendChild(lookCtaWrap);
      }
      recSec.appendChild(recHead);

      const recGrid = document.createElement('div');
      recGrid.className = 'pdp-recs-grid';
      related.forEach((relItem) => {
        const card = createCompactProductCard(relItem);
        recGrid.appendChild(card);
      });
      recSec.appendChild(recGrid);
      container.appendChild(recSec);
    }

    pdpViewEl.appendChild(container);
    showOnlyContainer(pdpViewEl);
  }

  function createCompactProductCard(item) {
    const card = document.createElement('article');
    card.className = 'sf-card sf-card--compact';

    const media = document.createElement('div');
    media.className = 'sf-card-media';
    const mediaLink = document.createElement('a');
    mediaLink.className = 'sf-card-media-link';
    mediaLink.href = `/products/${encodeURIComponent(item.id)}`;
    mediaLink.dataset.spaLink = '';
    mediaLink.setAttribute('aria-label', `Inspect ${item.name}`);
    const img = document.createElement('img');
    img.src = item.image;
    img.alt = item.name;
    img.width = 640;
    img.height = 800;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    const b = bridge();
    if (b && typeof b.applyImgFramingClass === 'function') b.applyImgFramingClass(img, item.image);
    mediaLink.appendChild(img);
    media.appendChild(mediaLink);
    card.appendChild(media);

    const body = document.createElement('div');
    body.className = 'sf-card-body';
    const kicker = document.createElement('span');
    kicker.className = 'sf-card-kicker';
    kicker.textContent = ORDER_NAMES[item.orderRank] || 'Maison Atelier';
    const top = document.createElement('div');
    top.className = 'sf-card-top';
    const h3 = document.createElement('h3');
    h3.className = 'sf-card-title';
    const a = document.createElement('a');
    a.href = `/products/${encodeURIComponent(item.id)}`;
    a.dataset.spaLink = '';
    a.className = 'sf-card-title-link';
    a.textContent = item.name;
    h3.appendChild(a);
    const pr = document.createElement('span');
    pr.className = 'sf-card-price';
    pr.textContent = formatPrice(item.price);
    top.appendChild(h3);
    top.appendChild(pr);

    const controls = document.createElement('div');
    controls.className = 'sf-card-controls sf-card-controls--compact';
    const availVariants = Array.isArray(item.variants) ? item.variants.filter((v) => v.a) : [];
    const defaultColor = Array.isArray(item.swatches) && item.swatches[0] ? item.swatches[0].name : '';

    if (availVariants.length <= 1 && availVariants[0]) {
      const singleVar = availVariants[0];
      const bar = document.createElement('div');
      bar.className = 'sf-card-compact-bar';

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'sf-add-btn';
      addBtn.textContent = `Add · ${singleVar.o.join(' / ')}`;
      addBtn.addEventListener('click', () => {
        const br = bridge();
        if (!br) return;
        br.addToBag([{ id: singleVar.id, quantity: 1, color: defaultColor }]);
        addBtn.textContent = 'Added ✓';
        window.setTimeout(() => {
          addBtn.textContent = `Add · ${singleVar.o.join(' / ')}`;
        }, 1400);
      });

      const qvBtn = document.createElement('button');
      qvBtn.type = 'button';
      qvBtn.className = 'sf-guide-btn';
      qvBtn.textContent = 'Quick View';
      qvBtn.addEventListener('click', () => {
        const br = bridge();
        if (br) br.openQuickView(item.id, { triggerEl: qvBtn });
      });

      bar.appendChild(addBtn);
      bar.appendChild(qvBtn);
      controls.appendChild(bar);
    } else {
      const bar = document.createElement('div');
      bar.className = 'sf-card-compact-bar';

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'sf-select-toggle-btn';
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.textContent = 'Select size';

      const qvBtn = document.createElement('button');
      qvBtn.type = 'button';
      qvBtn.className = 'sf-guide-btn';
      qvBtn.textContent = 'Quick View';
      qvBtn.addEventListener('click', () => {
        const br = bridge();
        if (br) br.openQuickView(item.id, { triggerEl: qvBtn });
      });

      bar.appendChild(toggleBtn);
      bar.appendChild(qvBtn);
      controls.appendChild(bar);

      const drawer = document.createElement('div');
      drawer.className = 'sf-card-size-drawer';
      drawer.hidden = true;

      const sizeSelect = document.createElement('select');
      sizeSelect.className = 'sf-size-select';
      sizeSelect.setAttribute('aria-label', `Select ${item.optionLabel || 'Size'} for ${item.name}`);

      const ph = document.createElement('option');
      ph.value = '';
      ph.textContent = `Choose ${item.optionLabel || 'size'}…`;
      sizeSelect.appendChild(ph);

      for (const v of availVariants) {
        const opt = document.createElement('option');
        opt.value = String(v.id);
        opt.textContent = v.o.join(' / ');
        sizeSelect.appendChild(opt);
      }

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'sf-add-btn';
      addBtn.textContent = 'Add to bag';
      addBtn.addEventListener('click', () => {
        if (!sizeSelect.value) {
          sizeSelect.focus();
          return;
        }
        const br = bridge();
        if (!br) return;
        const vid = Number(sizeSelect.value);
        if (!Number.isSafeInteger(vid)) return;
        br.addToBag([{ id: vid, quantity: 1, color: defaultColor }]);
        addBtn.textContent = 'Added ✓';
        window.setTimeout(() => {
          addBtn.textContent = 'Add to bag';
        }, 1400);
      });

      drawer.appendChild(sizeSelect);
      drawer.appendChild(addBtn);
      controls.appendChild(drawer);

      toggleBtn.addEventListener('click', () => {
        const nextOpen = drawer.hidden;
        drawer.hidden = !nextOpen;
        toggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
        toggleBtn.textContent = nextOpen ? 'Close sizing' : 'Select size';
        if (nextOpen) sizeSelect.focus();
      });
    }

    body.appendChild(kicker);
    body.appendChild(top);
    body.appendChild(controls);
    card.appendChild(body);
    return card;
  }

  // ---- Search Results Full Page View (/search) ----
  function renderSearchView(route, router) {
    if (!searchViewEl) return;
    const query = route.q || '';
    const results = searchAtelierCatalog(query);
    updateSeoMeta({
      title: query ? `Search: ${query} — Maison Atelier` : 'Search Archive — Maison Atelier',
      description: 'Search Women’s and Men’s runway garments, Italian fabrics, footwear, and complete looks.',
    });

    searchViewEl.textContent = '';
    const container = document.createElement('div');
    container.className = 'sf-container';

    const header = document.createElement('div');
    header.className = 'sf-head';
    header.innerHTML = `
      <div class="sf-head-copy">
        <span class="sf-eyebrow">Archive Discovery</span>
        <h1 id="search-page-title" class="sf-title">Search Maison Atelier</h1>
        <p class="sf-lead">Filter across 27 seasonal SKUs, natural fabrics, SKU codes, and 12 styled runway looks.</p>
      </div>
    `;
    container.appendChild(header);

    const form = document.createElement('form');
    form.className = 'search-page-form';
    form.setAttribute('role', 'search');
    const inp = document.createElement('input');
    inp.type = 'search';
    inp.value = query;
    inp.placeholder = 'Search trench, loafers, merino, indigo, Tailored Atelier...';
    inp.setAttribute('aria-label', 'Search catalog');
    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.textContent = 'Search';
    form.appendChild(inp);
    form.appendChild(btn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      router.navigate(`/search${inp.value.trim() ? `?q=${encodeURIComponent(inp.value.trim())}` : ''}`);
    });
    container.appendChild(form);

    if (!query.trim()) {
      const chipsWrap = document.createElement('div');
      chipsWrap.className = 'search-suggestions';
      const lbl = document.createElement('p');
      lbl.className = 'pdp-label';
      lbl.textContent = 'Suggested searches';
      chipsWrap.appendChild(lbl);
      const chipsRow = document.createElement('div');
      chipsRow.className = 'search-chips';
      ['Gabardine', 'Loafers', 'Merino', 'Selvedge Denim', 'Tailored Atelier', 'Cashmere'].forEach((term) => {
        const a = document.createElement('a');
        a.href = `/search?q=${encodeURIComponent(term)}`;
        a.dataset.spaLink = '';
        a.className = 'search-chip';
        a.textContent = term;
        chipsRow.appendChild(a);
      });
      chipsWrap.appendChild(chipsRow);
      container.appendChild(chipsWrap);
    } else {
      const metaP = document.createElement('p');
      metaP.className = 'search-results-count';
      metaP.textContent = `${results.total} ${results.total === 1 ? 'result' : 'results'} for "${query}"`;
      container.appendChild(metaP);

      if (results.looks.length > 0) {
        const lSec = document.createElement('div');
        lSec.className = 'search-looks-sec';
        const lh2 = document.createElement('h2');
        lh2.className = 'search-subhead';
        lh2.textContent = `Matching Runway Looks (${results.looks.length})`;
        lSec.appendChild(lh2);
        const lGrid = document.createElement('div');
        lGrid.className = 'search-looks-grid';
        results.looks.forEach(({ look, slug }) => {
          const card = document.createElement('a');
          card.href = `/looks/${slug}`;
          card.dataset.spaLink = '';
          card.className = 'search-look-card';
          card.innerHTML = `<img src="${look.thumbImage || look.image}" alt="" width="320" height="568" loading="lazy" decoding="async" referrerpolicy="no-referrer"><div><span>${look.gender === 'women' ? 'Women' : 'Men'}</span><h3></h3><p></p></div>`;
          card.querySelector('img').alt = `${look.name} runway look`;
          card.querySelector('h3').textContent = look.name;
          card.querySelector('p').textContent = look.description;
          lGrid.appendChild(card);
        });
        lSec.appendChild(lGrid);
        container.appendChild(lSec);
      }

      if (results.items.length > 0) {
        const pSec = document.createElement('div');
        const ph2 = document.createElement('h2');
        ph2.className = 'search-subhead';
        ph2.textContent = `Archive Pieces (${results.items.length})`;
        pSec.appendChild(ph2);
        const grid = document.createElement('div');
        grid.className = 'sf-grid';
        results.items.forEach((it) => grid.appendChild(createCompactProductCard(it)));
        pSec.appendChild(grid);
        container.appendChild(pSec);
      }

      if (results.total === 0) {
        const empty = document.createElement('div');
        empty.className = 'sf-empty';
        empty.innerHTML = `<p>No runway looks or pieces matched "${query}". Try searching by material (wool, silk, leather) or silhouette.</p>`;
        container.appendChild(empty);
      }
    }

    searchViewEl.appendChild(container);
    showOnlyContainer(searchViewEl);
  }

  // ---- Supporting Editorial Pages (/pages/about, /pages/shipping, /pages/contact) ----
  function renderInfoPage(route) {
    if (!infoPageViewEl) return;
    const spec = PAGE_COPY[route.pageId] || PAGE_COPY.about;
    updateSeoMeta({
      title: `${spec.title} — Maison Atelier`,
      description: spec.lead,
    });

    infoPageViewEl.textContent = '';
    const container = document.createElement('div');
    container.className = 'sf-container sf-info-container';

    const tabs = document.createElement('div');
    tabs.className = 'info-subnav';
    tabs.innerHTML = `
      <a href="/pages/about" data-spa-link class="${route.pageId === 'about' ? 'is-active' : ''}">Atelier Craft</a>
      <a href="/pages/shipping" data-spa-link class="${route.pageId === 'shipping' ? 'is-active' : ''}">Shipping &amp; Returns</a>
      <a href="/pages/contact" data-spa-link class="${route.pageId === 'contact' ? 'is-active' : ''}">Private Contact</a>
    `;
    container.appendChild(tabs);

    const head = document.createElement('div');
    head.className = 'info-head';
    head.innerHTML = `<span class="sf-eyebrow">${spec.eyebrow}</span><h1 id="info-page-title" class="sf-title">${spec.title}</h1><p class="sf-lead">${spec.lead}</p>`;
    container.appendChild(head);

    const sectionsGrid = document.createElement('div');
    sectionsGrid.className = 'info-cards-grid';
    spec.sections.forEach((sec) => {
      const card = document.createElement('article');
      card.className = 'info-card';
      const h2 = document.createElement('h2');
      h2.textContent = sec.heading;
      const p = document.createElement('p');
      p.textContent = sec.body;
      card.appendChild(h2);
      card.appendChild(p);
      sectionsGrid.appendChild(card);
    });
    container.appendChild(sectionsGrid);

    if (route.pageId === 'contact') {
      const formWrap = document.createElement('form');
      formWrap.className = 'info-contact-form';
      formWrap.noValidate = true;
      formWrap.innerHTML = `
        <h2>Request a Private Styling Consultation</h2>
        <div class="bag-field-row">
          <div class="bag-field"><label for="contact-name">Full name</label><input id="contact-name" type="text" placeholder="Elena Rostova" required></div>
          <div class="bag-field"><label for="contact-email">Email</label><input id="contact-email" type="email" placeholder="elena@studio.com" required></div>
        </div>
        <div class="bag-field">
          <label for="contact-topic">Consultation focus</label>
          <input id="contact-topic" type="text" placeholder="Tailoring fit consultation / Capsule look reservation" required>
        </div>
        <p id="contact-status" class="sf-dispatch-status" role="status" aria-live="polite"></p>
        <button type="submit" class="bag-primary-btn">Send Atelier Inquiry</button>
      `;
      formWrap.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = formWrap.querySelector('#contact-name').value.trim();
        const email = formWrap.querySelector('#contact-email').value.trim();
        const topic = formWrap.querySelector('#contact-topic').value.trim();
        const st = formWrap.querySelector('#contact-status');
        if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !topic) {
          st.classList.add('is-error');
          st.textContent = 'Please provide your name, a valid email address, and inquiry note.';
          return;
        }
        st.classList.remove('is-error');
        st.textContent = `Inquiry received for ${name}. Our Mercer Street styling specialist will respond to ${email}.`;
        formWrap.reset();
      });
      container.appendChild(formWrap);
    }

    infoPageViewEl.appendChild(container);
    showOnlyContainer(infoPageViewEl);
  }

  // ---- Customer Account, Order History & Admin Console (/account) ----
  function formatAccountMoney(cents) {
    return formatPrice((Number(cents) || 0) / 100);
  }

  function formatAccountDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function createFieldGroup(id, labelText, { type = 'text', placeholder = '', autocomplete = '', required = true, minLength = null } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'bag-field';
    const lbl = document.createElement('label');
    lbl.htmlFor = id;
    lbl.textContent = labelText;
    const inp = document.createElement('input');
    inp.id = id;
    inp.type = type;
    if (placeholder) inp.placeholder = placeholder;
    if (autocomplete) inp.autocomplete = autocomplete;
    if (required) inp.required = true;
    if (minLength) inp.minLength = minLength;
    wrap.appendChild(lbl);
    wrap.appendChild(inp);
    return { wrap, input: inp };
  }

  async function renderAccountView(route, router) {
    if (!accountViewEl) return;
    const br = bridge();
    const auth = br?.auth || null;

    updateSeoMeta({
      title: 'Client Account & Orders — Maison Atelier',
      description: 'Sign in to access saved runway looks, synced wishlist pieces, and verified order history.',
    });

    if (auth && !auth.isHydrated()) {
      await auth.hydrate();
    }

    const user = auth ? auth.getUser() : null;
    accountViewEl.textContent = '';

    const container = document.createElement('div');
    container.className = 'sf-container sf-account-container';

    const head = document.createElement('div');
    head.className = 'account-head';
    const headCopy = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.className = 'sf-eyebrow';
    eyebrow.textContent = user ? 'Private Client Portal' : 'Atelier Membership';
    const h1 = document.createElement('h1');
    h1.id = 'account-page-title';
    h1.className = 'sf-title';
    h1.textContent = user ? `Welcome, ${user.fullName || user.email}` : 'Client Account';
    const lead = document.createElement('p');
    lead.className = 'sf-lead';
    lead.textContent = user
      ? `${user.email} · ${user.role === 'admin' ? 'Atelier Administrator' : 'Client Member'} · HTTP-only encrypted session`
      : 'Sign in or create an account to persist saved pieces, curated runway looks, and verified order history across devices.';
    headCopy.appendChild(eyebrow);
    headCopy.appendChild(h1);
    headCopy.appendChild(lead);
    head.appendChild(headCopy);

    if (user && auth) {
      const headActions = document.createElement('div');
      headActions.className = 'account-head-actions';
      const roleTag = document.createElement('span');
      roleTag.className = `account-role-tag${user.role === 'admin' ? ' is-admin' : ''}`;
      roleTag.textContent = user.role === 'admin' ? 'Role: Admin' : 'Role: Customer';
      const signOutBtn = document.createElement('button');
      signOutBtn.type = 'button';
      signOutBtn.id = 'account-signout-btn';
      signOutBtn.className = 'sf-link-btn';
      signOutBtn.textContent = 'Sign Out';
      signOutBtn.addEventListener('click', async () => {
        signOutBtn.disabled = true;
        await auth.logout();
        br?.showToast?.('Signed out cleanly');
        renderAccountView({ ...route, tab: 'orders' }, router);
      });
      headActions.appendChild(roleTag);
      headActions.appendChild(signOutBtn);
      head.appendChild(headActions);
    }

    container.appendChild(head);

    // ---- GUEST SIGN-IN / REGISTER PORTAL ----
    if (!user) {
      const guestSavedCount = (br?.wishlist?.getIds?.().length || 0) + (br?.savedLooks?.getSlugs?.().length || 0);
      if (guestSavedCount > 0) {
        const mergeBanner = document.createElement('p');
        mergeBanner.className = 'account-merge-note';
        mergeBanner.textContent = `You have ${guestSavedCount} saved item(s)/look(s) in this browser — signing in or creating an account merges them automatically into your private archive.`;
        container.appendChild(mergeBanner);
      }

      const authGrid = document.createElement('div');
      authGrid.className = 'account-auth-grid';

      // Sign In Card
      const loginCard = document.createElement('form');
      loginCard.className = 'account-card';
      loginCard.id = 'account-login-form';
      loginCard.noValidate = true;
      const loginH2 = document.createElement('h2');
      loginH2.textContent = 'Sign In';
      const loginSub = document.createElement('p');
      loginSub.className = 'account-card-sub';
      loginSub.textContent = 'Access your synced archive, saved looks, and order receipts.';
      const loginEmail = createFieldGroup('login-email', 'Email address', {
        type: 'email',
        placeholder: 'claire@studio.com',
        autocomplete: 'email',
      });
      const loginPass = createFieldGroup('login-password', 'Password', {
        type: 'password',
        placeholder: 'At least 8 characters',
        autocomplete: 'current-password',
        minLength: 8,
      });
      const loginErr = document.createElement('p');
      loginErr.className = 'bag-checkout-error';
      loginErr.setAttribute('role', 'alert');
      loginErr.hidden = true;
      const loginBtn = document.createElement('button');
      loginBtn.type = 'submit';
      loginBtn.id = 'login-submit-btn';
      loginBtn.className = 'bag-primary-btn';
      loginBtn.textContent = 'Sign In';

      loginCard.appendChild(loginH2);
      loginCard.appendChild(loginSub);
      loginCard.appendChild(loginEmail.wrap);
      loginCard.appendChild(loginPass.wrap);
      loginCard.appendChild(loginErr);
      loginCard.appendChild(loginBtn);

      loginCard.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginErr.hidden = true;
        if (!auth) return;
        loginBtn.disabled = true;
        loginBtn.textContent = 'Verifying…';
        try {
          await auth.login({
            email: loginEmail.input.value.trim(),
            password: loginPass.input.value,
          });
          br?.showToast?.('Signed in — archive synced');
          renderAccountView({ view: 'account', path: '/account', tab: 'orders' }, router);
        } catch (err) {
          loginErr.textContent = err?.message || 'Unable to sign in.';
          loginErr.hidden = false;
        } finally {
          loginBtn.disabled = false;
          loginBtn.textContent = 'Sign In';
        }
      });

      // Create Account Card
      const regCard = document.createElement('form');
      regCard.className = 'account-card';
      regCard.id = 'account-register-form';
      regCard.noValidate = true;
      const regH2 = document.createElement('h2');
      regH2.textContent = 'Create Account';
      const regSub = document.createElement('p');
      regSub.className = 'account-card-sub';
      regSub.textContent = 'New client registrations start with standard customer privileges.';
      const regName = createFieldGroup('reg-name', 'Full name', {
        type: 'text',
        placeholder: 'Claire Laurent',
        autocomplete: 'name',
      });
      const regEmail = createFieldGroup('reg-email', 'Email address', {
        type: 'email',
        placeholder: 'claire@studio.com',
        autocomplete: 'email',
      });
      const regPass = createFieldGroup('reg-password', 'Password (min 8 characters)', {
        type: 'password',
        placeholder: 'Minimum 8 characters',
        autocomplete: 'new-password',
        minLength: 8,
      });
      const regErr = document.createElement('p');
      regErr.className = 'bag-checkout-error';
      regErr.setAttribute('role', 'alert');
      regErr.hidden = true;
      const regBtn = document.createElement('button');
      regBtn.type = 'submit';
      regBtn.id = 'register-submit-btn';
      regBtn.className = 'bag-primary-btn';
      regBtn.textContent = 'Create Client Account';

      regCard.appendChild(regH2);
      regCard.appendChild(regSub);
      regCard.appendChild(regName.wrap);
      regCard.appendChild(regEmail.wrap);
      regCard.appendChild(regPass.wrap);
      regCard.appendChild(regErr);
      regCard.appendChild(regBtn);

      regCard.addEventListener('submit', async (e) => {
        e.preventDefault();
        regErr.hidden = true;
        if (!auth) return;
        regBtn.disabled = true;
        regBtn.textContent = 'Creating Account…';
        try {
          await auth.register({
            fullName: regName.input.value.trim(),
            email: regEmail.input.value.trim(),
            password: regPass.input.value,
          });
          br?.showToast?.('Client account created');
          renderAccountView({ view: 'account', path: '/account', tab: 'orders' }, router);
        } catch (err) {
          regErr.textContent = err?.message || 'Unable to create account.';
          regErr.hidden = false;
        } finally {
          regBtn.disabled = false;
          regBtn.textContent = 'Create Client Account';
        }
      });

      authGrid.appendChild(loginCard);
      authGrid.appendChild(regCard);
      container.appendChild(authGrid);
      accountViewEl.appendChild(container);
      showOnlyContainer(accountViewEl);
      return;
    }

    // ---- AUTHENTICATED CUSTOMER / ADMIN PORTAL ----
    const activeTab =
      route.tab === 'admin' && user.role === 'admin'
        ? 'admin'
        : route.tab === 'saved'
          ? 'saved'
          : 'orders';

    const tabsNav = document.createElement('div');
    tabsNav.className = 'account-tabs';
    tabsNav.setAttribute('role', 'tablist');
    tabsNav.setAttribute('aria-label', 'Account sections');

    const tabDefs = [
      { id: 'orders', label: 'Order History' },
      { id: 'saved', label: `Saved Pieces & Looks (${(br?.wishlist?.getIds?.().length || 0) + (br?.savedLooks?.getSlugs?.().length || 0)})` },
    ];
    if (user.role === 'admin') {
      tabDefs.push({ id: 'admin', label: 'Admin & Audit Log' });
    }

    for (const def of tabDefs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `account-tab${activeTab === def.id ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', activeTab === def.id ? 'true' : 'false');
      btn.textContent = def.label;
      btn.addEventListener('click', () => {
        router.navigate(`/account${def.id === 'orders' ? '' : `?tab=${def.id}`}`, { scroll: false });
      });
      tabsNav.appendChild(btn);
    }
    container.appendChild(tabsNav);

    const panelWrap = document.createElement('div');
    panelWrap.className = 'account-panel-wrap';
    container.appendChild(panelWrap);

    if (activeTab === 'orders') {
      const loadingP = document.createElement('p');
      loadingP.className = 'account-card-sub';
      loadingP.textContent = 'Loading verified orders…';
      panelWrap.appendChild(loadingP);

      auth
        .apiFetch('/api/account/orders', { method: 'GET' })
        .then((data) => {
          panelWrap.textContent = '';
          const orders = Array.isArray(data.orders) ? data.orders : [];
          if (orders.length === 0) {
            const emptyBox = document.createElement('div');
            emptyBox.className = 'account-card';
            const emptyTitle = document.createElement('h2');
            emptyTitle.textContent = 'No Orders Yet';
            const emptyCopy = document.createElement('p');
            emptyCopy.className = 'account-card-sub';
            emptyCopy.textContent = 'Orders placed while signed in appear here with live payment and fulfillment statuses.';
            const shopLink = document.createElement('a');
            shopLink.href = '/collections/all';
            shopLink.dataset.spaLink = '';
            shopLink.className = 'sf-reset-btn';
            shopLink.textContent = 'Explore Archive Collection';
            emptyBox.appendChild(emptyTitle);
            emptyBox.appendChild(emptyCopy);
            emptyBox.appendChild(shopLink);
            panelWrap.appendChild(emptyBox);
            return;
          }

          const list = document.createElement('div');
          list.className = 'account-orders-list';
          for (const ord of orders) {
            const card = document.createElement('article');
            card.className = 'account-order-card';

            const top = document.createElement('div');
            top.className = 'account-order-top';
            const numWrap = document.createElement('div');
            const numEl = document.createElement('h2');
            numEl.className = 'account-order-num';
            numEl.textContent = `Order #${ord.orderNumber}`;
            const dateEl = document.createElement('p');
            dateEl.className = 'account-order-meta';
            dateEl.textContent = `${formatAccountDate(ord.createdAt)}${ord.isDemo ? ' · Demo Order' : ''}`;
            numWrap.appendChild(numEl);
            numWrap.appendChild(dateEl);

            const badges = document.createElement('div');
            badges.className = 'account-order-badges';
            const payBadge = document.createElement('span');
            payBadge.className = `account-status-badge is-${ord.paymentStatus}`;
            payBadge.textContent = `Payment: ${ord.paymentStatus}`;
            const fulBadge = document.createElement('span');
            fulBadge.className = `account-status-badge is-${ord.fulfillmentStatus}`;
            fulBadge.textContent = `Fulfillment: ${ord.fulfillmentStatus}`;
            badges.appendChild(payBadge);
            badges.appendChild(fulBadge);

            top.appendChild(numWrap);
            top.appendChild(badges);
            card.appendChild(top);

            const itemsUl = document.createElement('ul');
            itemsUl.className = 'account-order-items';
            for (const it of ord.items || []) {
              const li = document.createElement('li');
              li.textContent = `${it.quantity}× ${it.productName} (${it.size}${it.colorway ? ` · ${it.colorway}` : ''}) — ${formatAccountMoney(it.lineTotalCents)}`;
              itemsUl.appendChild(li);
            }
            card.appendChild(itemsUl);

            const foot = document.createElement('div');
            foot.className = 'account-order-foot';
            const shipText = document.createElement('span');
            shipText.textContent = ord.customer?.address
              ? `Ship to: ${ord.customer.address}, ${ord.customer.city} ${ord.customer.postal}`
              : 'Shipping details verified';
            const totalEl = document.createElement('strong');
            totalEl.textContent = `Total: ${formatAccountMoney(ord.totalCents)}`;
            foot.appendChild(shipText);
            foot.appendChild(totalEl);
            card.appendChild(foot);

            list.appendChild(card);
          }
          panelWrap.appendChild(list);
        })
        .catch((err) => {
          panelWrap.textContent = '';
          const errP = document.createElement('p');
          errP.className = 'bag-checkout-error';
          errP.textContent = err?.message || 'Unable to load order history.';
          panelWrap.appendChild(errP);
        });
    } else if (activeTab === 'saved') {
      const savedGrid = document.createElement('div');
      savedGrid.className = 'account-saved-section';

      const looks = br?.savedLooks?.getLooks?.() || [];
      const looksHeading = document.createElement('h2');
      looksHeading.className = 'search-subhead';
      looksHeading.textContent = `Saved Runway Looks (${looks.length})`;
      savedGrid.appendChild(looksHeading);

      if (looks.length === 0) {
        const noLooks = document.createElement('p');
        noLooks.className = 'account-card-sub';
        noLooks.textContent = 'No runway looks saved yet. Tap "Save Look" on any Women’s or Men’s runway silhouette.';
        savedGrid.appendChild(noLooks);
      } else {
        const lGrid = document.createElement('div');
        lGrid.className = 'search-looks-grid';
        for (const lk of looks) {
          const slug = getLookSlug(lk);
          const card = document.createElement('div');
          card.className = 'account-look-tile';
          const img = document.createElement('img');
          img.src = lk.thumbImage || lk.image;
          img.alt = `${lk.name} runway look`;
          img.width = 240;
          img.height = 320;
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          const metaDiv = document.createElement('div');
          metaDiv.className = 'account-look-tile-body';
          const edSpan = document.createElement('span');
          edSpan.className = 'sf-eyebrow';
          edSpan.textContent = lk.gender === 'women' ? 'Women’s Runway' : 'Men’s Runway';
          const titleH3 = document.createElement('h3');
          titleH3.textContent = lk.name;
          const actionsRow = document.createElement('div');
          actionsRow.className = 'account-tile-actions';
          const openLink = document.createElement('a');
          openLink.href = `/looks/${slug}`;
          openLink.dataset.spaLink = '';
          openLink.className = 'sf-link-btn';
          openLink.textContent = 'Open Look';
          const remBtn = document.createElement('button');
          remBtn.type = 'button';
          remBtn.className = 'sf-link-btn';
          remBtn.textContent = 'Remove';
          remBtn.addEventListener('click', () => {
            br?.savedLooks?.toggle(slug);
            renderAccountView(route, router);
          });
          actionsRow.appendChild(openLink);
          actionsRow.appendChild(remBtn);
          metaDiv.appendChild(edSpan);
          metaDiv.appendChild(titleH3);
          metaDiv.appendChild(actionsRow);
          card.appendChild(img);
          card.appendChild(metaDiv);
          lGrid.appendChild(card);
        }
        savedGrid.appendChild(lGrid);
      }

      const savedIds = br?.wishlist?.getIds?.() || [];
      const piecesHeading = document.createElement('h2');
      piecesHeading.className = 'search-subhead';
      piecesHeading.textContent = `Saved Archive Pieces (${savedIds.length})`;
      savedGrid.appendChild(piecesHeading);

      if (savedIds.length === 0) {
        const noPieces = document.createElement('p');
        noPieces.className = 'account-card-sub';
        noPieces.textContent = 'No individual pieces saved yet.';
        savedGrid.appendChild(noPieces);
      } else {
        const pGrid = document.createElement('div');
        pGrid.className = 'sf-grid';
        for (const pid of savedIds) {
          const item = getProductById(pid);
          if (item) pGrid.appendChild(createCompactProductCard(item));
        }
        savedGrid.appendChild(pGrid);
      }

      panelWrap.appendChild(savedGrid);
    } else if (activeTab === 'admin' && user.role === 'admin') {
      const adminWrap = document.createElement('div');
      adminWrap.className = 'account-admin-wrap';

      const ordersSection = document.createElement('div');
      ordersSection.className = 'account-card';
      const ordH2 = document.createElement('h2');
      ordH2.textContent = 'Order Fulfillment & Refund Controls';
      const ordListEl = document.createElement('div');
      ordListEl.className = 'account-admin-orders';
      ordListEl.textContent = 'Loading orders…';
      ordersSection.appendChild(ordH2);
      ordersSection.appendChild(ordListEl);

      const auditSection = document.createElement('div');
      auditSection.className = 'account-card';
      const audH2 = document.createElement('h2');
      audH2.textContent = 'Immutable Audit Ledger';
      const audSub = document.createElement('p');
      audSub.className = 'account-card-sub';
      audSub.textContent = 'All authentication events, admin status transitions, refunds, and webhook updates are logged.';
      const audTableWrap = document.createElement('div');
      audTableWrap.className = 'account-audit-wrap';
      audTableWrap.textContent = 'Loading audit trail…';
      auditSection.appendChild(audH2);
      auditSection.appendChild(audSub);
      auditSection.appendChild(audTableWrap);

      adminWrap.appendChild(ordersSection);
      adminWrap.appendChild(auditSection);
      panelWrap.appendChild(adminWrap);

      async function loadAdminPanels() {
        try {
          const [ordData, logData] = await Promise.all([
            auth.apiFetch('/api/admin/orders?limit=30', { method: 'GET' }),
            auth.apiFetch('/api/admin/audit-logs?limit=40', { method: 'GET' }),
          ]);

          ordListEl.textContent = '';
          const orders = Array.isArray(ordData.orders) ? ordData.orders : [];
          if (orders.length === 0) {
            const p = document.createElement('p');
            p.className = 'account-card-sub';
            p.textContent = 'No orders recorded yet.';
            ordListEl.appendChild(p);
          } else {
            for (const ord of orders) {
              const row = document.createElement('div');
              row.className = 'admin-order-row';

              const info = document.createElement('div');
              const title = document.createElement('strong');
              title.textContent = `#${ord.orderNumber} · ${formatAccountMoney(ord.totalCents)}`;
              const meta = document.createElement('p');
              meta.className = 'account-order-meta';
              meta.textContent = `${ord.customer?.email || 'Guest'} · Pay: ${ord.paymentStatus} · Fulfill: ${ord.fulfillmentStatus}`;
              info.appendChild(title);
              info.appendChild(meta);

              const controls = document.createElement('div');
              controls.className = 'admin-order-controls';

              const select = document.createElement('select');
              select.className = 'sf-size-select';
              select.setAttribute('aria-label', `Fulfillment status for ${ord.orderNumber}`);
              ['unfulfilled', 'reserved', 'packed', 'shipped', 'delivered', 'cancelled'].forEach((st) => {
                const opt = document.createElement('option');
                opt.value = st;
                opt.textContent = st;
                if (st === ord.fulfillmentStatus) opt.selected = true;
                select.appendChild(opt);
              });
              select.addEventListener('change', async () => {
                try {
                  await auth.apiFetch(`/api/admin/orders/${encodeURIComponent(ord.orderNumber)}/status`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ fulfillmentStatus: select.value }),
                  });
                  br?.showToast?.(`Order #${ord.orderNumber} updated to ${select.value}`);
                  loadAdminPanels();
                } catch (err) {
                  br?.showToast?.(err?.message || 'Status update failed');
                }
              });
              controls.appendChild(select);

              if (ord.paymentStatus !== 'refunded') {
                const refundBtn = document.createElement('button');
                refundBtn.type = 'button';
                refundBtn.className = 'sf-link-btn';
                refundBtn.textContent = 'Issue Refund';
                refundBtn.addEventListener('click', async () => {
                  refundBtn.disabled = true;
                  try {
                    await auth.apiFetch(`/api/admin/orders/${encodeURIComponent(ord.orderNumber)}/refund`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ reason: 'Admin portal refund' }),
                    });
                    br?.showToast?.(`Order #${ord.orderNumber} refunded`);
                    loadAdminPanels();
                  } catch (err) {
                    refundBtn.disabled = false;
                    br?.showToast?.(err?.message || 'Refund failed');
                  }
                });
                controls.appendChild(refundBtn);
              }

              row.appendChild(info);
              row.appendChild(controls);
              ordListEl.appendChild(row);
            }
          }

          audTableWrap.textContent = '';
          const logs = Array.isArray(logData.logs) ? logData.logs : [];
          if (logs.length === 0) {
            const p = document.createElement('p');
            p.className = 'account-card-sub';
            p.textContent = 'No audit entries yet.';
            audTableWrap.appendChild(p);
          } else {
            const table = document.createElement('table');
            table.className = 'account-audit-table';
            const thead = document.createElement('thead');
            const headTr = document.createElement('tr');
            ['Time', 'Actor', 'Action', 'Entity', 'Change'].forEach((col) => {
              const th = document.createElement('th');
              th.textContent = col;
              headTr.appendChild(th);
            });
            thead.appendChild(headTr);
            table.appendChild(thead);

            const tbody = document.createElement('tbody');
            for (const entry of logs) {
              const tr = document.createElement('tr');
              const cTime = document.createElement('td');
              cTime.textContent = formatAccountDate(entry.createdAt);
              const cActor = document.createElement('td');
              cActor.textContent = entry.actorEmail ? `${entry.actorEmail} (${entry.actorRole})` : entry.actorRole;
              const cAction = document.createElement('td');
              cAction.textContent = entry.action;
              const cEntity = document.createElement('td');
              cEntity.textContent = `${entry.entityType}:${entry.entityId}`;
              const cChange = document.createElement('td');
              cChange.textContent = entry.newState ? JSON.stringify(entry.newState) : '—';
              tr.appendChild(cTime);
              tr.appendChild(cActor);
              tr.appendChild(cAction);
              tr.appendChild(cEntity);
              tr.appendChild(cChange);
              tbody.appendChild(tr);
            }
            table.appendChild(tbody);
            audTableWrap.appendChild(table);
          }
        } catch (err) {
          ordListEl.textContent = err?.message || 'Unable to load admin data.';
        }
      }

      loadAdminPanels();
    }

    accountViewEl.appendChild(container);
    showOnlyContainer(accountViewEl);
  }

  // ---- Predictive Search Modal ----
  function renderPredictiveResults(q) {
    if (!predictiveResultsEl) return;
    predictiveResultsEl.textContent = '';
    const trimmed = (q || '').trim();
    if (!trimmed) {
      const pop = document.createElement('div');
      pop.className = 'search-modal-empty';
      pop.innerHTML = '<p class="pdp-label">Popular Atelier Searches</p>';
      const row = document.createElement('div');
      row.className = 'search-chips';
      ['Wool Trench', 'Espresso Loafers', 'Merino', 'Wide Denim', 'Tailored Atelier'].forEach((term) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'search-chip';
        btn.textContent = term;
        btn.addEventListener('click', () => {
          if (predictiveInput) {
            predictiveInput.value = term;
            renderPredictiveResults(term);
          }
        });
        row.appendChild(btn);
      });
      pop.appendChild(row);
      predictiveResultsEl.appendChild(pop);
      return;
    }

    const res = searchAtelierCatalog(trimmed);
    if (res.total === 0) {
      const empty = document.createElement('p');
      empty.className = 'bag-empty';
      empty.textContent = `No archive pieces or runway looks matched "${trimmed}".`;
      predictiveResultsEl.appendChild(empty);
      return;
    }

    if (res.looks.length > 0) {
      const group = document.createElement('div');
      group.className = 'search-modal-group';
      const lbl = document.createElement('p');
      lbl.className = 'pdp-label';
      lbl.textContent = 'Runway Looks';
      group.appendChild(lbl);
      res.looks.slice(0, 3).forEach(({ look, slug }) => {
        const a = document.createElement('a');
        a.href = `/looks/${slug}`;
        a.dataset.spaLink = '';
        a.className = 'search-hit-row';
        a.innerHTML = `<img src="${look.thumbImage || look.image}" alt="" width="48" height="60" loading="lazy" decoding="async" referrerpolicy="no-referrer"><div><strong></strong><span></span></div>`;
        a.querySelector('img').alt = `${look.name} runway look`;
        a.querySelector('strong').textContent = look.name;
        a.querySelector('span').textContent = `${look.gender === 'women' ? 'Women’s Runway' : 'Men’s Runway'} · ${look.products.length} layers`;
        a.addEventListener('click', () => {
          if (searchDialog && searchDialog.open) searchDialog.close();
        });
        group.appendChild(a);
      });
      predictiveResultsEl.appendChild(group);
    }

    if (res.items.length > 0) {
      const group = document.createElement('div');
      group.className = 'search-modal-group';
      const lbl = document.createElement('p');
      lbl.className = 'pdp-label';
      lbl.textContent = 'Archive Pieces';
      group.appendChild(lbl);
      res.items.slice(0, 6).forEach((item) => {
        const a = document.createElement('a');
        a.href = `/products/${encodeURIComponent(item.id)}`;
        a.dataset.spaLink = '';
        a.className = 'search-hit-row';
        a.innerHTML = `<img src="${item.image}" alt="" width="48" height="60" loading="lazy" decoding="async" referrerpolicy="no-referrer"><div><strong></strong><span></span></div><span class="search-hit-price">${formatPrice(item.price)}</span>`;
        a.querySelector('img').alt = item.name;
        a.querySelector('strong').textContent = item.name;
        a.querySelector('span').textContent = `${item.gender === 'women' ? 'Women' : 'Men'} · ${item.brand}`;
        a.addEventListener('click', () => {
          if (searchDialog && searchDialog.open) searchDialog.close();
        });
        group.appendChild(a);
      });
      predictiveResultsEl.appendChild(group);
    }
  }

  // ---- Router Orchestration ----
  const router = createRouter({
    onNavigate(route, meta) {
      const br = bridge();
      updateActiveNavLink(route.view, route.pageId);
      window.dispatchEvent(new CustomEvent('atelier:route-change', { detail: route }));

      if (route.view === 'product') {
        renderProductView(route);
        if (meta.scroll) window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      if (route.view === 'search') {
        renderSearchView(route, router);
        if (meta.scroll) window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      if (route.view === 'page') {
        renderInfoPage(route);
        if (meta.scroll) window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      if (route.view === 'account') {
        renderAccountView(route, router);
        if (meta.scroll) window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      // Home / Collection / Look views all mount #home-views
      showOnlyContainer(homeViewsEl);
      const rw = br && br.getRunwayEl();

      if (route.view === 'collection') {
        updateSeoMeta({
          title: `${route.gender === 'women' ? 'Women’s' : route.gender === 'men' ? 'Men’s' : 'Archive'} Collection — Maison Atelier`,
          description: 'Explore Women’s and Men’s five-layer capsule pieces.',
        });
        if (br && br.catalog) {
          br.catalog.setFilterState({
            gender: route.gender,
            filter: route.filter,
            sort: route.sort,
            q: route.q,
          });
        }
        const colEl = document.getElementById('collection');
        if (colEl && (meta.source !== 'popstate' || route.view === 'collection')) {
          colEl.scrollIntoView({ behavior: meta.source === 'init' ? 'auto' : 'smooth', block: 'start' });
        }
        return;
      }

      if (route.view === 'look' && route.slug && rw) {
        const allLooks = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks];
        const foundLook = allLooks.find((lk) => getLookSlug(lk) === route.slug);
        if (foundLook) {
          suppressRunwaySync = true;
          const targetGender = foundLook.gender === 'men' ? 'men' : 'women';
          const gLooks = targetGender === 'men' ? CATALOG_DATA.looks : CATALOG_DATA.womenLooks;
          const idx = Math.max(0, gLooks.indexOf(foundLook));
          if (typeof rw.setGender === 'function') rw.setGender(targetGender);
          if (typeof rw.goToLook === 'function') rw.goToLook(idx, true);
          if (route.grade && typeof rw.setGrade === 'function') rw.setGrade(route.grade);
          if (br && br.catalog) br.catalog.setFilterState({ gender: targetGender });
          suppressRunwaySync = false;
          updateSeoMeta({
            title: `${foundLook.name} — Maison Atelier`,
            description: foundLook.description,
          });
        }
        if (meta.scroll) window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      }

      // Default home '/'
      updateSeoMeta({
        title: 'Maison Atelier — Runway Archive',
        description: 'Twelve looks, styled head to toe. Explore Women’s & Men’s runways, switch lighting presets, and inspect every garment layer.',
      });
      if (rw) {
        suppressRunwaySync = true;
        if (route.gender && typeof rw.setGender === 'function') rw.setGender(route.gender);
        if (Number.isInteger(route.lookIdx) && typeof rw.goToLook === 'function') rw.goToLook(route.lookIdx, true);
        if (route.grade && typeof rw.setGrade === 'function') rw.setGrade(route.grade);
        if (route.gender && br && br.catalog) br.catalog.setFilterState({ gender: route.gender });
        suppressRunwaySync = false;
      }
      if (meta.scroll) window.scrollTo({ top: 0, behavior: 'instant' });
    },
  });

  if (bridge()) {
    bridge().navigate = (url, opts) => router.navigate(url, opts);
  }

  // Intercept internal SPA links + smooth-scroll home fragments
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const scrollTrigger = target.closest('[data-spa-scroll]');
    if (scrollTrigger) {
      e.preventDefault();
      const targetId = scrollTrigger.dataset.spaScroll;
      if (router.getCurrent().view !== 'home') {
        router.navigate('/');
      }
      requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      return;
    }

    const link = target.closest('a[data-spa-link]');
    if (link) {
      const href = link.getAttribute('href');
      if (href && href.startsWith('/')) {
        e.preventDefault();
        router.navigate(href);
      }
    }
  });

  // Runway -> URL & Collection Gender Bidirectional Sync
  window.addEventListener('atelier:runway-state', (e) => {
    if (suppressRunwaySync) return;
    const curRoute = router.getCurrent();
    const { gender, lookIdx, grade } = e.detail || {};
    const br = bridge();
    if (curRoute.view === 'home') {
      router.updateQuery({ view: 'home', gender, lookIdx, grade }, { replace: true });
    }
    if (br && br.catalog && gender && curRoute.view === 'home') {
      const fState = br.catalog.getFilterState();
      if (fState.gender !== gender && fState.gender !== 'all') {
        br.catalog.setFilterState({ gender });
      }
    }
  });

  // Search modal wiring
  function openSearchModal() {
    if (!searchDialog) return;
    if (typeof searchDialog.showModal === 'function') {
      if (!searchDialog.open) searchDialog.showModal();
    } else {
      searchDialog.setAttribute('open', '');
    }
    if (predictiveInput) {
      renderPredictiveResults(predictiveInput.value);
      predictiveInput.focus();
    }
  }

  if (openSearchBtn) {
    openSearchBtn.addEventListener('click', openSearchModal);
  }
  if (closeSearchBtn && searchDialog) {
    closeSearchBtn.addEventListener('click', () => searchDialog.close());
  }
  if (searchDialog) {
    searchDialog.addEventListener('click', (e) => {
      if (e.target === searchDialog) searchDialog.close();
    });
  }
  if (predictiveInput) {
    predictiveInput.addEventListener('input', () => {
      renderPredictiveResults(predictiveInput.value);
    });
  }
  if (predictiveForm) {
    predictiveForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = predictiveInput ? predictiveInput.value.trim() : '';
      if (searchDialog && searchDialog.open) searchDialog.close();
      router.navigate(`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    });
  }

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchModal();
    }
  });

  window.addEventListener('atelier:order-placed', () => {
    const cur = router.getCurrent();
    if (cur.view === 'account') {
      renderAccountView(cur, router);
    }
  });

  router.start();
})();
