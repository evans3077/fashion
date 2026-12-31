import { resolveSizeGuideCategory, getSizeGuideChart } from './size-guide.js';
import { LOOK_GRADES, DEFAULT_GRADE, resolveLookGrade, getLookGradePreset } from './look-filters.js';
import {
  ALLOWED_HOST,
  CATALOG_DATA,
  ALL_COLLECTION_ITEMS,
  FREE_SHIPPING_THRESHOLD,
  LOOKBOOK_EDITS,
  getLooksByGender,
  getPinSpecsByGender,
  getSwatchForItem,
  getLookSlug,
  computeBagTotals,
  computeCartSummary,
  computeFreeShippingProgress,
  computeLookBundlePricing,
  getRecommendedDefaultVariant,
  updateBagEntryVariant,
  queryCollectionItems,
} from './catalog.js';
import { parseRoute } from './router.js';
import { computeStageMetrics, computeBodyTransform } from './runway-layout.js';
import {
  DEFAULT_THEME_PRESET_ID,
  THEME_PRESETS,
  resolveThemePreset,
  getThemePreset,
  getPresetCssVariables,
  getAnnouncementMessages,
  formatDiscountPercent,
} from './theme-presets.js';

(() => {
  'use strict';

  const STORAGE_KEY = 'runway-styling-bag-v3';
  const WISHLIST_STORAGE_KEY = 'runway-wishlist-v1';
  const SAVED_LOOKS_STORAGE_KEY = 'runway-saved-looks-v1';
  const GENDER_STORAGE_KEY = 'runway-gender-v1';
  const GRADE_STORAGE_KEY = 'runway-look-grade-v1';
  const THEME_PRESET_STORAGE_KEY = 'atelier-theme-preset-v1';
  const ORDERS_STORAGE_KEY = 'runway-orders-v1';
  const PIN_HINT_STORAGE_KEY = 'runway-pin-hint-dismissed-v1';

  const moneyFmt = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  });

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function resolveGender(val) {
    return val === 'men' ? 'men' : 'women';
  }

  function applyImgFramingClass(imgEl, src) {
    if (!imgEl) return;
    const url = typeof src === 'string' ? src : '';
    const isCutout = /(?:source-|original-look-|women-look-)/i.test(url);
    const isModelPhoto = /(?:women_look_|lookbook_)/i.test(url);
    imgEl.classList.toggle('is-cutout', isCutout);
    imgEl.classList.toggle('is-model-photo', !isCutout && isModelPhoto);
  }

  const ITEM_BY_ID = new Map(ALL_COLLECTION_ITEMS.map((item) => [item.id, item]));

  function validateCatalog(data) {
    if (!data || !Array.isArray(data.items)) {
      throw new Error('The product list could not load.');
    }
    const variantMap = new Map();
    for (const item of data.items) {
      if (
        !item ||
        typeof item.id !== 'string' ||
        typeof item.name !== 'string' ||
        typeof item.price !== 'number' ||
        !Number.isFinite(item.price) ||
        item.price < 0 ||
        !Array.isArray(item.variants)
      ) {
        throw new Error('The product list is unavailable.');
      }
      for (const v of item.variants) {
        if (
          !v ||
          !Number.isSafeInteger(v.id) ||
          typeof v.a !== 'boolean' ||
          !Array.isArray(v.o) ||
          !v.o.every((o) => typeof o === 'string')
        ) {
          throw new Error('The product list is unavailable.');
        }
        variantMap.set(v.id, { item, variant: v });
      }
    }
    return { catalog: data, variantMap };
  }

  function createHeartSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M12 20.4l-1.35-1.23C5.4 14.36 2 11.27 2 7.5 2 4.42 4.42 2 7.5 2c1.74 0 3.41.81 4.5 2.09C13.09 2.81 14.76 2 16.5 2 19.58 2 22 4.42 22 7.5c0 3.77-3.4 6.86-8.65 11.68L12 20.4z'
    );
    svg.appendChild(path);
    return svg;
  }

  function getDefaultVariant(item) {
    return getRecommendedDefaultVariant(item);
  }

  function readGuestJsonArray(key, limit = 60) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, limit) : [];
    } catch {
      return [];
    }
  }

  function clearGuestCacheKeys() {
    try {
      localStorage.removeItem(WISHLIST_STORAGE_KEY);
      localStorage.removeItem(SAVED_LOOKS_STORAGE_KEY);
      localStorage.removeItem(ORDERS_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }

  const AuthStore = (() => {
    let currentUser = null;
    let csrfToken = '';
    let hydrated = false;
    let hydratePromise = null;
    const listeners = new Set();

    function syncAuthUi() {
      document.querySelectorAll('[data-auth-label]').forEach((el) => {
        if (!currentUser) {
          el.textContent = 'Account';
        } else {
          const first = (currentUser.fullName || '').trim().split(/\s+/)[0];
          el.textContent = first ? first : 'Account';
        }
      });
      const linkEl = document.getElementById('header-account-link');
      if (linkEl) {
        linkEl.classList.toggle('is-signed-in', Boolean(currentUser));
        linkEl.setAttribute(
          'aria-label',
          currentUser
            ? `Signed in as ${currentUser.email} — view account and orders`
            : 'Customer account and order history'
        );
      }
    }

    function notify() {
      syncAuthUi();
      for (const cb of listeners) {
        try {
          cb({ authenticated: Boolean(currentUser), user: currentUser, hydrated });
        } catch {
          // ignore subscriber errors
        }
      }
    }

    async function ensureCsrfToken({ force = false } = {}) {
      if (csrfToken && !force) return csrfToken;
      const res = await fetch('/api/auth/csrf', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (data && typeof data.csrfToken === 'string') {
        csrfToken = data.csrfToken;
      }
      return csrfToken;
    }

    async function apiFetch(url, options = {}) {
      const method = String(options.method || 'GET').toUpperCase();
      const headers = new Headers(options.headers || {});
      if (!headers.has('Accept')) headers.set('Accept', 'application/json');

      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const token = await ensureCsrfToken();
        if (token) headers.set('X-CSRF-Token', token);
      }

      const res = await fetch(url, {
        ...options,
        method,
        headers,
        credentials: 'same-origin',
      });

      const data = await res.json().catch(() => ({}));
      if (data && typeof data.csrfToken === 'string') {
        csrfToken = data.csrfToken;
      }

      if (!res.ok) {
        const err = new Error(data.error || `Request failed (${res.status})`);
        err.status = res.status;
        err.code = data.code || 'REQUEST_FAILED';
        err.details = data.details || null;
        throw err;
      }
      return data;
    }

    function collectGuestCachePayload() {
      const wishlistProductIds = readGuestJsonArray(WISHLIST_STORAGE_KEY, 60).filter(
        (id) => typeof id === 'string' && ITEM_BY_ID.has(id)
      );
      const savedLookSlugs = readGuestJsonArray(SAVED_LOOKS_STORAGE_KEY, 24).filter(
        (s) => typeof s === 'string'
      );
      const guestOrderNumbers = readGuestJsonArray(ORDERS_STORAGE_KEY, 20)
        .map((o) => (o && typeof o.orderNum === 'string' ? o.orderNum : null))
        .filter(Boolean);
      return { wishlistProductIds, savedLookSlugs, guestOrderNumbers };
    }

    function applyAccountLists(wishlistIds, savedSlugs) {
      if (Array.isArray(wishlistIds) && typeof WishlistStore?.setFromServer === 'function') {
        WishlistStore.setFromServer(wishlistIds);
      }
      if (Array.isArray(savedSlugs) && typeof SavedLooksStore?.setFromServer === 'function') {
        SavedLooksStore.setFromServer(savedSlugs);
      }
    }

    async function hydrate({ force = false } = {}) {
      if (hydrated && !force && hydratePromise) return hydratePromise;
      if (hydratePromise && !force) return hydratePromise;

      hydratePromise = (async () => {
        try {
          const data = await apiFetch('/api/auth/me', { method: 'GET' });
          hydrated = true;
          if (data.authenticated && data.user) {
            currentUser = data.user;
            const guest = collectGuestCachePayload();
            if (
              guest.wishlistProductIds.length > 0 ||
              guest.savedLookSlugs.length > 0 ||
              guest.guestOrderNumbers.length > 0
            ) {
              try {
                const merged = await apiFetch('/api/account/merge', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(guest),
                });
                applyAccountLists(merged.wishlistProductIds, merged.savedLookSlugs);
                clearGuestCacheKeys();
              } catch {
                applyAccountLists(data.wishlistProductIds || [], data.savedLookSlugs || []);
              }
            } else {
              applyAccountLists(data.wishlistProductIds || [], data.savedLookSlugs || []);
            }
          } else {
            currentUser = null;
          }
        } catch {
          hydrated = true;
          currentUser = null;
        }
        notify();
        return { authenticated: Boolean(currentUser), user: currentUser };
      })();

      return hydratePromise;
    }

    async function register({ fullName, email, password }) {
      const guest = collectGuestCachePayload();
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          password,
          ...guest,
        }),
      });
      currentUser = data.user || null;
      hydrated = true;
      clearGuestCacheKeys();
      applyAccountLists(
        data.accountState?.wishlistProductIds || [],
        data.accountState?.savedLookSlugs || []
      );
      notify();
      return currentUser;
    }

    async function login({ email, password }) {
      const guest = collectGuestCachePayload();
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          ...guest,
        }),
      });
      currentUser = data.user || null;
      hydrated = true;
      clearGuestCacheKeys();
      applyAccountLists(
        data.accountState?.wishlistProductIds || [],
        data.accountState?.savedLookSlugs || []
      );
      notify();
      return currentUser;
    }

    async function logout() {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      } finally {
        currentUser = null;
        hydrated = true;
        clearGuestCacheKeys();
        applyAccountLists([], []);
        notify();
      }
    }

    async function bootstrapAdmin(secret = '') {
      const data = await apiFetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret }),
      });
      if (data.user) {
        currentUser = data.user;
        notify();
      }
      return currentUser;
    }

    function onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    }

    syncAuthUi();

    return {
      hydrate,
      register,
      login,
      logout,
      bootstrapAdmin,
      apiFetch,
      ensureCsrfToken,
      isAuthenticated: () => Boolean(currentUser),
      getUser: () => currentUser,
      isHydrated: () => hydrated,
      onChange,
    };
  })();

  const WishlistStore = (() => {
    let savedIds = [];
    const listeners = new Set();

    function load() {
      try {
        const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((id) => typeof id === 'string' && ITEM_BY_ID.has(id)).slice(0, 60);
      } catch {
        return [];
      }
    }

    function saveGuestCache() {
      if (AuthStore.isAuthenticated()) return;
      try {
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(savedIds));
      } catch {
        // ignore storage errors
      }
    }

    function syncUI() {
      const savedSet = new Set(savedIds);
      document.querySelectorAll('[data-wishlist-count]').forEach((el) => {
        el.textContent = String(savedIds.length);
      });
      document.querySelectorAll('[data-wishlist-btn]').forEach((btn) => {
        const id = btn.dataset.wishlistBtn;
        const active = savedSet.has(id);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        const item = ITEM_BY_ID.get(id);
        const labelBase = item ? item.name : 'piece';
        btn.setAttribute('aria-label', active ? `Remove ${labelBase} from saved` : `Save ${labelBase} to wishlist`);
      });
    }

    function notify() {
      syncUI();
      for (const cb of listeners) {
        try {
          cb(savedIds);
        } catch {
          // ignore
        }
      }
    }

    function setFromServer(ids = []) {
      const seen = new Set();
      savedIds = [];
      for (const id of ids) {
        if (typeof id === 'string' && ITEM_BY_ID.has(id) && !seen.has(id)) {
          seen.add(id);
          savedIds.push(id);
        }
      }
      notify();
    }

    function has(id) {
      return savedIds.includes(id);
    }

    function toggle(id) {
      if (!ITEM_BY_ID.has(id)) return false;
      let added = false;
      const previousIds = savedIds.slice();
      if (savedIds.includes(id)) {
        savedIds = savedIds.filter((entry) => entry !== id);
      } else {
        savedIds = [id, ...savedIds].slice(0, 60);
        added = true;
      }

      if (AuthStore.isAuthenticated()) {
        notify();
        const op = added
          ? AuthStore.apiFetch('/api/account/wishlist', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ productId: id }),
            })
          : AuthStore.apiFetch(`/api/account/wishlist/${encodeURIComponent(id)}`, {
              method: 'DELETE',
            });
        op.then((res) => {
          if (Array.isArray(res?.productIds)) {
            setFromServer(res.productIds);
          }
        }).catch(() => {
          savedIds = previousIds;
          notify();
        });
      } else {
        saveGuestCache();
        notify();
      }
      return added;
    }

    function getIds() {
      return savedIds.slice();
    }

    function getSet() {
      return new Set(savedIds);
    }

    function onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    }

    function init() {
      savedIds = load();
      syncUI();
    }

    return { init, has, toggle, getIds, getSet, syncUI, onChange, setFromServer };
  })();

  WishlistStore.init();

  const SavedLooksStore = (() => {
    const ALL_LOOKS = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks];
    const LOOK_BY_SLUG = new Map(ALL_LOOKS.map((lk) => [getLookSlug(lk), lk]));
    let savedSlugs = [];
    const listeners = new Set();

    function load() {
      try {
        const raw = localStorage.getItem(SAVED_LOOKS_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter((slug) => typeof slug === 'string' && LOOK_BY_SLUG.has(slug)).slice(0, 24);
      } catch {
        return [];
      }
    }

    function saveGuestCache() {
      if (AuthStore.isAuthenticated()) return;
      try {
        localStorage.setItem(SAVED_LOOKS_STORAGE_KEY, JSON.stringify(savedSlugs));
      } catch {
        // ignore
      }
    }

    function syncUI() {
      const savedSet = new Set(savedSlugs);
      document.querySelectorAll('[data-rw-save-look]').forEach((btn) => {
        const slug = btn.dataset.rwSaveLook;
        const active = savedSet.has(slug);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.textContent = active ? 'Look Saved ✓' : 'Save Look';
      });
    }

    function notify() {
      syncUI();
      for (const cb of listeners) {
        try {
          cb(savedSlugs);
        } catch {
          // ignore
        }
      }
    }

    function setFromServer(slugs = []) {
      const seen = new Set();
      savedSlugs = [];
      for (const slug of slugs) {
        if (typeof slug === 'string' && LOOK_BY_SLUG.has(slug) && !seen.has(slug)) {
          seen.add(slug);
          savedSlugs.push(slug);
        }
      }
      notify();
    }

    function has(slug) {
      return savedSlugs.includes(slug);
    }

    function toggle(slug) {
      if (!LOOK_BY_SLUG.has(slug)) return false;
      let added = false;
      const previousSlugs = savedSlugs.slice();
      if (savedSlugs.includes(slug)) {
        savedSlugs = savedSlugs.filter((s) => s !== slug);
      } else {
        savedSlugs = [slug, ...savedSlugs].slice(0, 24);
        added = true;
      }

      if (AuthStore.isAuthenticated()) {
        notify();
        const op = added
          ? AuthStore.apiFetch('/api/account/saved-looks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ lookSlug: slug }),
            })
          : AuthStore.apiFetch(`/api/account/saved-looks/${encodeURIComponent(slug)}`, {
              method: 'DELETE',
            });
        op.then((res) => {
          if (Array.isArray(res?.lookSlugs)) {
            setFromServer(res.lookSlugs);
          }
        }).catch(() => {
          savedSlugs = previousSlugs;
          notify();
        });
      } else {
        saveGuestCache();
        notify();
      }
      return added;
    }

    function getSlugs() {
      return savedSlugs.slice();
    }

    function getLooks() {
      return savedSlugs.map((s) => LOOK_BY_SLUG.get(s)).filter(Boolean);
    }

    function onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    }

    savedSlugs = load();
    return { has, toggle, getSlugs, getLooks, syncUI, onChange, setFromServer, LOOK_BY_SLUG };
  })();

  let activeThemePreset = getThemePreset(DEFAULT_THEME_PRESET_ID);
  try {
    activeThemePreset = getThemePreset(localStorage.getItem(THEME_PRESET_STORAGE_KEY));
  } catch {
    activeThemePreset = getThemePreset(DEFAULT_THEME_PRESET_ID);
  }

  function getActiveBundleDiscountRate() {
    return activeThemePreset && Number.isFinite(activeThemePreset.bundleDiscountRate)
      ? activeThemePreset.bundleDiscountRate
      : 0.1;
  }

  function applyThemePresetTokens(preset) {
    const vars = getPresetCssVariables(preset);
    const rootStyle = document.documentElement.style;
    const rwEl = document.getElementById('runway');
    for (const [prop, val] of Object.entries(vars)) {
      rootStyle.setProperty(prop, val);
      if (rwEl && prop.startsWith('--rw-')) {
        rwEl.style.setProperty(prop, val);
      }
    }
    document.documentElement.dataset.themePreset = preset.id;
    document.documentElement.style.colorScheme = preset.id === 'noir-architectural' ? 'dark' : 'light';
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && vars['--sf-paper']) {
      themeMeta.setAttribute('content', vars['--sf-paper']);
    }
  }

  applyThemePresetTokens(activeThemePreset);

  const StylingBag = (() => {
    let entries = [];
    let variantIndex = null;
    let toastTimer = null;
    let activeTab = 'bag';
    let bagStage = 'cart'; // 'cart' | 'checkout' | 'confirm'
    let runtimeConfig = {
      loaded: false,
      demoMode: true,
      stripePublishableKey: '',
      stripeConfigured: false,
      currency: 'USD',
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      fullLookDiscountRate: 0.1,
    };
    let stripeJsPromise = null;
    let activeStripeInstance = null;
    let activeStripeElements = null;
    let activePaymentElement = null;
    let activeCheckoutState = null;

    const dialog = document.getElementById('bag-dialog');
    const openBtn = document.getElementById('open-bag');
    const closeBtn = document.getElementById('close-bag');
    const cartViewEl = document.getElementById('bag-cart-view');
    const checkoutPanelEl = document.getElementById('bag-checkout-panel');
    const checkoutBackBtn = document.getElementById('checkout-back');
    const checkoutModeBadgeEl = document.getElementById('checkout-mode-badge');
    const checkoutModeCopyEl = document.getElementById('checkout-mode-copy');
    const checkoutSummaryEl = document.getElementById('checkout-summary');
    const stripeWrapEl = document.getElementById('stripe-element-wrap');
    const stripeStatusEl = document.getElementById('stripe-element-status');
    const stripeMountEl = document.getElementById('stripe-payment-element');
    const placeOrderBtnEl = document.getElementById('place-order-btn');
    const checkoutErrorEl = document.getElementById('checkout-error');
    const confirmPanelEl = document.getElementById('bag-confirmation-panel');
    const confirmKickerEl = document.getElementById('confirm-order-kicker');
    const confirmNumberEl = document.getElementById('confirm-order-number');
    const confirmCopyEl = document.getElementById('confirm-order-copy');
    const confirmReceiptEl = document.getElementById('confirm-order-receipt');
    const confirmContinueBtn = document.getElementById('confirm-continue');
    const itemsEl = document.getElementById('bag-items');
    const savedLooksListEl = document.getElementById('saved-looks-list');
    const wishlistEl = document.getElementById('wishlist-items');
    const summaryBreakdownEl = document.getElementById('bag-summary-breakdown');
    const totalEl = document.getElementById('bag-total');
    const footEl = document.getElementById('bag-drawer-foot');
    const shippingBarEl = document.getElementById('bag-shipping-bar');
    const shippingCopyEl = document.getElementById('bag-shipping-copy');
    const shippingTrackEl = document.getElementById('bag-shipping-track');
    const shippingFillEl = document.getElementById('bag-shipping-fill');
    const upsellsEl = document.getElementById('bag-upsells');
    const upsellsListEl = document.getElementById('bag-upsells-list');
    const checkoutBtn = document.getElementById('checkout-bag');
    const exportBtn = document.getElementById('export-bag');
    const copyBtn = document.getElementById('copy-bag');
    const clearBtn = document.getElementById('clear-bag');
    const statusEl = document.getElementById('bag-status');
    const drawerTabs = dialog ? Array.from(dialog.querySelectorAll('[data-drawer-tab]')) : [];
    const bagPanelEl = document.getElementById('drawer-panel-bag');
    const wishlistPanelEl = document.getElementById('drawer-panel-wishlist');

    const UPSELL_IDS = ['w-taupe-tote', 'w-ivory-ribbed-tank', 'ribbed-knit-marvin', 'utility-twill-cap'];

    function ensureCatalog() {
      if (!variantIndex) {
        variantIndex = validateCatalog({ items: ALL_COLLECTION_ITEMS });
      }
      return variantIndex;
    }

    function load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter(
            (e) =>
              e &&
              Number.isSafeInteger(e.id) &&
              Number.isSafeInteger(e.quantity) &&
              e.quantity >= 1 &&
              e.quantity <= 20
          )
          .slice(0, 50)
          .map((e) => ({
            id: e.id,
            quantity: e.quantity,
            color: typeof e.color === 'string' ? e.color : '',
          }));
      } catch {
        return [];
      }
    }

    function save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      } catch {
        // Ignore storage errors
      }
    }

    function updateCounters() {
      const count = entries.reduce((sum, e) => sum + e.quantity, 0);
      document.querySelectorAll('[data-cart-count]').forEach((el) => {
        el.textContent = String(count);
      });
    }

    function showToast(message) {
      if (!statusEl) return;
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      statusEl.textContent = message;
      statusEl.classList.remove('is-on');
      void statusEl.offsetWidth;
      statusEl.classList.add('is-on');
      toastTimer = setTimeout(() => {
        statusEl.classList.remove('is-on');
        toastTimer = null;
      }, 2500);
    }

    function updateShippingProgress(subtotal) {
      if (!shippingBarEl || !shippingCopyEl || !shippingTrackEl || !shippingFillEl) return;
      const progress = computeFreeShippingProgress(subtotal, FREE_SHIPPING_THRESHOLD);
      shippingBarEl.classList.toggle('is-unlocked', progress.unlocked);
      shippingTrackEl.setAttribute('aria-valuenow', String(Math.round(progress.subtotal)));
      shippingFillEl.style.width = `${progress.pct}%`;

      if (progress.unlocked) {
        shippingCopyEl.textContent = 'Complimentary express shipping unlocked on your edit.';
      } else {
        shippingCopyEl.textContent = `Add ${moneyFmt.format(progress.remaining)} more for complimentary express shipping`;
      }
    }

    function setBagStage(nextStage) {
      bagStage = nextStage;
      if (cartViewEl) cartViewEl.hidden = nextStage !== 'cart';
      if (checkoutPanelEl) checkoutPanelEl.hidden = nextStage !== 'checkout';
      if (confirmPanelEl) confirmPanelEl.hidden = nextStage !== 'confirm';
      if (footEl) footEl.hidden = activeTab !== 'bag' || nextStage !== 'cart';
      if (shippingBarEl) shippingBarEl.hidden = activeTab !== 'bag' || nextStage !== 'cart';
    }

    function switchTab(tabName) {
      activeTab = tabName === 'wishlist' ? 'wishlist' : 'bag';
      drawerTabs.forEach((tab) => {
        const selected = tab.dataset.drawerTab === activeTab;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      });
      if (bagPanelEl) bagPanelEl.hidden = activeTab !== 'bag';
      if (wishlistPanelEl) wishlistPanelEl.hidden = activeTab !== 'wishlist';
      if (activeTab === 'wishlist') {
        if (footEl) footEl.hidden = true;
        if (shippingBarEl) shippingBarEl.hidden = true;
        renderWishlist();
      } else {
        setBagStage(bagStage === 'confirm' && entries.length === 0 ? 'confirm' : 'cart');
        render();
      }
    }

    function renderUpsells() {
      if (!upsellsEl || !upsellsListEl) return;
      const { variantMap } = ensureCatalog();
      const inBagItemIds = new Set();
      for (const entry of entries) {
        const found = variantMap.get(entry.id);
        if (found) inBagItemIds.add(found.item.id);
      }

      const candidates = UPSELL_IDS.map((id) => ITEM_BY_ID.get(id)).filter(
        (item) => item && !inBagItemIds.has(item.id)
      );

      upsellsListEl.textContent = '';
      if (candidates.length === 0) {
        upsellsEl.hidden = true;
        return;
      }
      upsellsEl.hidden = false;

      for (const item of candidates.slice(0, 3)) {
        const defaultVar = getDefaultVariant(item);
        if (!defaultVar) continue;

        const row = document.createElement('div');
        row.className = 'bag-upsell-row';

        const img = document.createElement('img');
        img.src = item.image;
        applyImgFramingClass(img, item.image);
        img.alt = item.name;
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        row.appendChild(img);

        const info = document.createElement('div');
        info.className = 'bag-upsell-info';
        const title = document.createElement('h4');
        title.textContent = item.name;
        const price = document.createElement('span');
        price.textContent = `${moneyFmt.format(item.price)} · ${item.optionLabel || 'Size'} ${defaultVar.o.join(' / ')}`;
        info.appendChild(title);
        info.appendChild(price);
        row.appendChild(info);

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'bag-upsell-add';
        addBtn.textContent = 'Add';
        addBtn.addEventListener('click', () => {
          add([{ id: defaultVar.id, quantity: 1 }]);
        });
        row.appendChild(addBtn);

        upsellsListEl.appendChild(row);
      }
    }

    function renderWishlist() {
      if (savedLooksListEl) {
        const looks = SavedLooksStore.getLooks();
        savedLooksListEl.textContent = '';
        if (looks.length > 0) {
          savedLooksListEl.hidden = false;
          const heading = document.createElement('h3');
          heading.className = 'saved-looks-heading';
          heading.textContent = `Saved Runway Looks (${looks.length})`;
          savedLooksListEl.appendChild(heading);
          looks.forEach((lk) => {
            const slug = getLookSlug(lk);
            const row = document.createElement('div');
            row.className = 'saved-look-row';
            const img = document.createElement('img');
            img.src = lk.thumbImage || lk.image;
            img.alt = `${lk.name} runway silhouette`;
            img.width = 48;
            img.height = 85;
            img.loading = 'lazy';
            img.referrerPolicy = 'no-referrer';
            const info = document.createElement('div');
            info.className = 'saved-look-info';
            const t = document.createElement('strong');
            t.textContent = lk.name;
            const m = document.createElement('span');
            m.textContent = `${lk.gender === 'women' ? 'Women’s Edit' : 'Men’s Archive'} · ${lk.products.length} pieces`;
            info.appendChild(t);
            info.appendChild(m);
            const openLookLink = document.createElement('a');
            openLookLink.href = `/looks/${slug}`;
            openLookLink.dataset.spaLink = '';
            openLookLink.className = 'sf-link-btn';
            openLookLink.textContent = 'Open';
            openLookLink.addEventListener('click', () => {
              if (dialog && dialog.open) dialog.close();
            });
            const remBtn = document.createElement('button');
            remBtn.type = 'button';
            remBtn.className = 'bag-remove';
            remBtn.setAttribute('aria-label', `Remove saved look ${lk.name}`);
            remBtn.textContent = '×';
            remBtn.addEventListener('click', () => {
              SavedLooksStore.toggle(slug);
              renderWishlist();
            });
            row.appendChild(img);
            row.appendChild(info);
            row.appendChild(openLookLink);
            row.appendChild(remBtn);
            savedLooksListEl.appendChild(row);
          });
        } else {
          savedLooksListEl.hidden = true;
        }
      }

      if (!wishlistEl) return;
      const savedIds = WishlistStore.getIds();
      wishlistEl.textContent = '';

      if (savedIds.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'bag-note';
        empty.textContent = 'No individual pieces bookmarked yet. Tap the heart icon on any collection piece or Quick View to save it.';
        wishlistEl.appendChild(empty);
        return;
      }

      for (const id of savedIds) {
        const item = ITEM_BY_ID.get(id);
        if (!item) continue;

        const row = document.createElement('div');
        row.className = 'bag-row';

        const img = document.createElement('img');
        img.src = item.image;
        applyImgFramingClass(img, item.image);
        img.alt = item.name;
        img.width = 64;
        img.height = 82;
        img.referrerPolicy = 'no-referrer';
        row.appendChild(img);

        const details = document.createElement('div');
        const title = document.createElement('h3');
        title.textContent = item.name;
        details.appendChild(title);

        const meta = document.createElement('p');
        meta.textContent = `${item.brand || 'Atelier'} · ${moneyFmt.format(item.price)}`;
        details.appendChild(meta);

        const controls = document.createElement('div');
        controls.className = 'bag-row-meta';

        const sizeSelect = document.createElement('select');
        sizeSelect.className = 'sf-size-select';
        sizeSelect.setAttribute('aria-label', `Select size for ${item.name}`);
        for (const v of item.variants) {
          if (!v.a) continue;
          const opt = document.createElement('option');
          opt.value = String(v.id);
          opt.textContent = v.o.join(' / ');
          sizeSelect.appendChild(opt);
        }
        controls.appendChild(sizeSelect);

        const moveBtn = document.createElement('button');
        moveBtn.type = 'button';
        moveBtn.className = 'wishlist-move-btn';
        moveBtn.textContent = 'Move to bag';
        moveBtn.addEventListener('click', () => {
          const variantId = Number(sizeSelect.value);
          if (!Number.isSafeInteger(variantId)) return;
          add([{ id: variantId, quantity: 1 }]);
        });
        controls.appendChild(moveBtn);

        const qvBtn = document.createElement('button');
        qvBtn.type = 'button';
        qvBtn.className = 'bag-link-btn';
        qvBtn.textContent = 'Quick View';
        qvBtn.addEventListener('click', () => {
          if (dialog && dialog.open) dialog.close();
          QuickViewModal.open(item.id, { triggerEl: openBtn });
        });
        controls.appendChild(qvBtn);

        details.appendChild(controls);
        row.appendChild(details);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'bag-remove';
        removeBtn.setAttribute('aria-label', `Remove ${item.name} from saved`);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => {
          WishlistStore.toggle(item.id);
          showToast('Removed from saved pieces');
        });
        row.appendChild(removeBtn);

        wishlistEl.appendChild(row);
      }
    }

    function render() {
      updateCounters();
      if (!itemsEl || !totalEl || !exportBtn) return;

      const { variantMap } = ensureCatalog();
      itemsEl.textContent = '';

      if (entries.length === 0) {
        updateShippingProgress(0);
        const emptyCard = document.createElement('div');
        emptyCard.className = 'bag-empty-card';
        const discountPct = formatDiscountPercent(getActiveBundleDiscountRate());
        const emptyTitle = document.createElement('h3');
        emptyTitle.className = 'bag-empty-title';
        emptyTitle.textContent = 'Your Styling Edit is Empty';
        const emptyCopy = document.createElement('p');
        emptyCopy.className = 'bag-note';
        emptyCopy.textContent =
          `Complete any Women’s or Men’s runway look to unlock an automatic ${discountPct} Full Look Edit savings and complimentary express shipping over $250.`;
        const browseBtn = document.createElement('button');
        browseBtn.type = 'button';
        browseBtn.className = 'bag-empty-cta';
        browseBtn.textContent = 'Browse Runway Looks';
        browseBtn.addEventListener('click', () => {
          if (dialog && dialog.open) dialog.close();
          const runwayEl = document.getElementById('runway');
          if (runwayEl) {
            runwayEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
        emptyCard.appendChild(emptyTitle);
        emptyCard.appendChild(emptyCopy);
        emptyCard.appendChild(browseBtn);
        itemsEl.appendChild(emptyCard);
        if (summaryBreakdownEl) {
          summaryBreakdownEl.hidden = true;
          summaryBreakdownEl.textContent = '';
        }
        totalEl.textContent = '';
        if (checkoutBtn) checkoutBtn.disabled = true;
        exportBtn.disabled = true;
        if (copyBtn) copyBtn.disabled = true;
        if (clearBtn) clearBtn.disabled = true;
        renderUpsells();
        return;
      }

      for (let entryIdx = 0; entryIdx < entries.length; entryIdx++) {
        const entry = entries[entryIdx];
        const found = variantMap.get(entry.id);
        if (!found) continue;
        const { item, variant } = found;
        const sizeLabel = variant.o.join(' / ');
        const matchedSwatch = getSwatchForItem(item, entry.color);
        const displayImage = (matchedSwatch && matchedSwatch.image) || item.image;
        const mediaFilter = (matchedSwatch && matchedSwatch.mediaFilter) || '';

        const isInternal = typeof item.url === 'string' && (item.url.startsWith('#') || item.url.startsWith('/'));
        let resolvedUrl = item.url || '#collection';
        if (!isInternal) {
          const parsedUrl = new URL(item.url);
          if (parsedUrl.hostname !== ALLOWED_HOST) {
            throw new Error('Invalid product host');
          }
          resolvedUrl = parsedUrl.toString();
        }

        const row = document.createElement('div');
        row.className = 'bag-row';

        const img = document.createElement('img');
        img.src = displayImage;
        applyImgFramingClass(img, displayImage);
        if (mediaFilter) img.style.filter = mediaFilter;
        img.alt = item.name;
        img.width = 64;
        img.height = 82;
        img.referrerPolicy = 'no-referrer';
        img.addEventListener(
          'error',
          () => {
            img.classList.add('is-broken');
          },
          { once: true }
        );
        row.appendChild(img);

        const details = document.createElement('div');
        const title = document.createElement('h3');
        title.textContent = item.name;
        details.appendChild(title);

        const meta = document.createElement('p');
        const colorPart = entry.color ? ` · ${entry.color}` : '';
        meta.textContent = `Size ${sizeLabel}${colorPart} · ${moneyFmt.format(item.price)} each`;
        details.appendChild(meta);

        const controlsRow = document.createElement('div');
        controlsRow.className = 'bag-row-meta';

        const availVariants = Array.isArray(item.variants) ? item.variants.filter((v) => v.a) : [];
        if (availVariants.length > 1) {
          const inlineSizeSelect = document.createElement('select');
          inlineSizeSelect.className = 'sf-size-select bag-size-select';
          inlineSizeSelect.setAttribute('aria-label', `Change size for ${item.name}`);
          for (const av of availVariants) {
            const opt = document.createElement('option');
            opt.value = String(av.id);
            opt.textContent = av.o.join(' / ');
            if (av.id === variant.id) opt.selected = true;
            inlineSizeSelect.appendChild(opt);
          }
          inlineSizeSelect.addEventListener('change', () => {
            const nextVarId = Number(inlineSizeSelect.value);
            if (!Number.isSafeInteger(nextVarId) || nextVarId === entry.id) return;
            const nextFound = variantMap.get(nextVarId);
            entries = updateBagEntryVariant(entries, entryIdx, nextVarId, variantMap);
            save();
            render();
            if (nextFound && nextFound.variant) {
              showToast(`Updated ${item.name} to ${nextFound.variant.o.join(' / ')}`);
            }
          });
          controlsRow.appendChild(inlineSizeSelect);
        }

        const qtyStepper = document.createElement('div');
        qtyStepper.className = 'bag-qty';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'bag-qty-btn';
        decBtn.setAttribute('aria-label', `Decrease quantity of ${item.name}`);
        decBtn.textContent = '−';
        decBtn.addEventListener('click', () => {
          if (entry.quantity <= 1) {
            entries = entries.filter((e) => !(e.id === entry.id && e.color === entry.color));
          } else {
            entry.quantity -= 1;
          }
          save();
          render();
        });

        const qtyVal = document.createElement('span');
        qtyVal.className = 'bag-qty-val';
        qtyVal.textContent = String(entry.quantity);

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.className = 'bag-qty-btn';
        incBtn.setAttribute('aria-label', `Increase quantity of ${item.name}`);
        incBtn.textContent = '+';
        incBtn.disabled = entry.quantity >= 20;
        incBtn.addEventListener('click', () => {
          if (entry.quantity < 20) {
            entry.quantity += 1;
            save();
            render();
          }
        });

        qtyStepper.appendChild(decBtn);
        qtyStepper.appendChild(qtyVal);
        qtyStepper.appendChild(incBtn);
        controlsRow.appendChild(qtyStepper);

        const link = document.createElement('a');
        link.href = resolvedUrl;
        if (isInternal) {
          link.textContent = 'View piece';
          link.addEventListener('click', (e) => {
            e.preventDefault();
            if (dialog && dialog.open) dialog.close();
            QuickViewModal.open(item.id, { triggerEl: openBtn });
          });
        } else {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = 'Original piece ↗';
        }
        controlsRow.appendChild(link);
        details.appendChild(controlsRow);

        row.appendChild(details);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'bag-remove';
        removeBtn.setAttribute('aria-label', `Remove ${item.name}`);
        removeBtn.textContent = '×';
        removeBtn.addEventListener('click', () => {
          entries = entries.filter((e) => !(e.id === entry.id && e.color === entry.color));
          save();
          render();
        });
        row.appendChild(removeBtn);

        itemsEl.appendChild(row);
      }

      const discountRate = getActiveBundleDiscountRate();
      const discountPct = formatDiscountPercent(discountRate);
      const summary = computeCartSummary(
        entries,
        variantMap,
        [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks],
        discountRate
      );
      updateShippingProgress(summary.finalTotal);

      if (summaryBreakdownEl) {
        summaryBreakdownEl.textContent = '';
        if (summary.bundleDiscount > 0) {
          summaryBreakdownEl.hidden = false;
          const subRow = document.createElement('div');
          subRow.className = 'bag-summary-row';
          subRow.innerHTML = '<span>Pieces subtotal</span><span></span>';
          subRow.lastChild.textContent = moneyFmt.format(summary.subtotal);
          summaryBreakdownEl.appendChild(subRow);

          for (const lk of summary.matchedLooks) {
            const discRow = document.createElement('div');
            discRow.className = 'bag-summary-row is-discount';
            const lbl = document.createElement('span');
            lbl.textContent = `Full Look Edit (${lk.name} · ${discountPct} off)`;
            const val = document.createElement('span');
            val.textContent = `−${moneyFmt.format(lk.savings)}`;
            discRow.appendChild(lbl);
            discRow.appendChild(val);
            summaryBreakdownEl.appendChild(discRow);
          }
        } else {
          summaryBreakdownEl.hidden = true;
        }
      }

      totalEl.textContent = `${summary.count} ${summary.count === 1 ? 'piece' : 'pieces'} · Total ${moneyFmt.format(summary.finalTotal)}`;
      if (checkoutBtn) checkoutBtn.disabled = false;
      exportBtn.disabled = false;
      if (copyBtn) copyBtn.disabled = false;
      if (clearBtn) clearBtn.disabled = false;
      renderUpsells();
    }

    function add(items) {
      const { variantMap } = ensureCatalog();
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Please choose an available size.');
      }
      for (const req of items) {
        const found = variantMap.get(req.id);
        if (!found || !found.variant.a) {
          throw new Error('Please choose an available size.');
        }
      }
      for (const req of items) {
        const qty = Number.isSafeInteger(req.quantity) && req.quantity > 0 ? req.quantity : 1;
        const color = typeof req.color === 'string' ? req.color : '';
        const existing = entries.find((e) => e.id === req.id && e.color === color);
        if (existing) {
          existing.quantity = Math.min(20, existing.quantity + qty);
        } else if (entries.length < 50) {
          entries.push({ id: req.id, quantity: Math.min(20, qty), color });
        }
      }
      save();
      render();
      showToast(items.length === 1 ? 'Piece added to your styling bag' : 'Look added to your styling bag');
    }

    function buildShortlistText() {
      const { variantMap } = ensureCatalog();
      const lines = [
        'MAISON ATELIER — STYLING SHORTLIST',
        'Reference prices; no order or payment has been placed.',
        '',
      ];
      for (const entry of entries) {
        const found = variantMap.get(entry.id);
        if (!found) continue;
        const { item, variant } = found;
        const sizeLabel = variant.o.join(' / ');
        const colorPart = entry.color ? ` · ${entry.color}` : '';
        const resolvedUrl =
          typeof item.url === 'string' && item.url.startsWith('#')
            ? `${window.location.origin}/${item.url}`
            : item.url;
        lines.push(`${item.name}${colorPart} · Size ${sizeLabel} · Quantity ${entry.quantity}\n${resolvedUrl}`);
      }
      return lines.join('\n\n');
    }

    function exportShortlist() {
      if (entries.length === 0) return;
      const blob = new Blob([buildShortlistText()], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'runway-outfit-shortlist.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function copyShortlist() {
      if (entries.length === 0) return;
      const text = buildShortlistText();
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(text);
        }
        if (copyBtn) {
          copyBtn.textContent = 'Copied ✓';
          setTimeout(() => {
            if (copyBtn) copyBtn.textContent = 'Copy shortlist';
          }, 1600);
        }
        showToast('Outfit shortlist copied');
      } catch {
        showToast('Use Download outfit shortlist to save');
      }
    }

    function clearBag() {
      if (entries.length === 0) return;
      entries = [];
      save();
      render();
      showToast('Styling bag cleared');
    }

    function renderCheckoutSummaryRows({ count, subtotalAmount, discountAmount, discountRateValue, shippingAmount, totalAmount }) {
      if (!checkoutSummaryEl) return;
      checkoutSummaryEl.textContent = '';
      const discountPct = formatDiscountPercent(discountRateValue);
      const rows = [[`Items (${count})`, moneyFmt.format(subtotalAmount)]];
      if (discountAmount > 0) {
        rows.push([`Full Look Edit Savings (${discountPct})`, `−${moneyFmt.format(discountAmount)}`]);
      }
      rows.push(['Express Shipping', shippingAmount === 0 ? 'Complimentary' : moneyFmt.format(shippingAmount)]);
      rows.push(['Order Total', moneyFmt.format(totalAmount)]);

      rows.forEach(([labelText, valText], i) => {
        const r = document.createElement('div');
        r.className = `bag-summary-row${i === rows.length - 1 ? ' is-bold' : ''}`;
        const l = document.createElement('span');
        l.textContent = labelText;
        const v = document.createElement('span');
        v.textContent = valText;
        r.appendChild(l);
        r.appendChild(v);
        checkoutSummaryEl.appendChild(r);
      });
    }

    async function loadStoreRuntimeConfig({ force = false } = {}) {
      if (runtimeConfig.loaded && !force) return runtimeConfig;
      try {
        const res = await fetch('/api/store-config', { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        runtimeConfig = {
          loaded: true,
          demoMode: Boolean(data.demoMode),
          stripePublishableKey: typeof data.stripePublishableKey === 'string' ? data.stripePublishableKey : '',
          stripeConfigured: Boolean(data.stripeConfigured),
          currency: data.currency || 'USD',
          freeShippingThreshold: Number(data.freeShippingThreshold) || FREE_SHIPPING_THRESHOLD,
          fullLookDiscountRate: Number(data.fullLookDiscountRate) || getActiveBundleDiscountRate(),
          fetchError: null,
        };
      } catch (err) {
        runtimeConfig = {
          ...runtimeConfig,
          loaded: true,
          fetchError: err?.message || 'Unable to verify checkout configuration.',
        };
      }
      return runtimeConfig;
    }

    function loadStripeJs() {
      if (window.Stripe) return Promise.resolve(window.Stripe);
      if (stripeJsPromise) return stripeJsPromise;
      stripeJsPromise = new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-stripe-js="true"]');
        if (existing) {
          existing.addEventListener('load', () => resolve(window.Stripe));
          existing.addEventListener('error', () => reject(new Error('Failed to load Stripe.js')));
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://js.stripe.com/v3/';
        script.async = true;
        script.dataset.stripeJs = 'true';
        script.onload = () => {
          if (window.Stripe) resolve(window.Stripe);
          else reject(new Error('Stripe.js initialized without Stripe constructor'));
        };
        script.onerror = () => reject(new Error('Unable to load Stripe payment library.'));
        document.head.appendChild(script);
      });
      return stripeJsPromise;
    }

    function unmountStripeElement() {
      if (activePaymentElement && typeof activePaymentElement.unmount === 'function') {
        try {
          activePaymentElement.unmount();
        } catch {
          // ignore unmount cleanup
        }
      }
      activePaymentElement = null;
      activeStripeElements = null;
      if (stripeMountEl) stripeMountEl.textContent = '';
    }

    function getCartSnapshotKey() {
      return entries.map((e) => `${e.id}:${e.quantity}:${e.color || ''}`).join('|');
    }

    async function initializeLiveStripeCheckout(summary) {
      unmountStripeElement();
      if (stripeWrapEl) stripeWrapEl.hidden = false;
      if (stripeStatusEl) {
        stripeStatusEl.textContent = 'Initializing encrypted payment form…';
        stripeStatusEl.hidden = false;
      }
      if (placeOrderBtnEl) {
        placeOrderBtnEl.disabled = true;
        placeOrderBtnEl.textContent = 'Preparing Secure Checkout…';
      }

      const snapshotKey = getCartSnapshotKey();
      const idempotencyKey =
        activeCheckoutState && activeCheckoutState.snapshotKey === snapshotKey
          ? activeCheckoutState.idempotencyKey
          : `atelier-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const primaryLookSlug = summary.matchedLooks?.[0]?.slug || null;
      const payload = {
        items: entries.map((e) => ({
          variantId: e.id,
          quantity: e.quantity,
          ...(e.color ? { colorway: e.color } : {}),
        })),
        ...(primaryLookSlug ? { lookSlug: primaryLookSlug } : {}),
        idempotencyKey,
      };

      let data = {};
      try {
        data = await AuthStore.apiFetch('/api/checkout/create-intent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(payload),
        });
      } catch (err) {
        throw new Error(err?.message || 'Live payment intent initialization failed.');
      }
      if (!data.clientSecret || !data.publishableKey) {
        throw new Error(data.error || 'Live payment intent initialization failed.');
      }

      activeCheckoutState = {
        ...data,
        snapshotKey,
      };

      if (data.pricing) {
        renderCheckoutSummaryRows({
          count: summary.count,
          subtotalAmount: (data.pricing.subtotalCents || 0) / 100,
          discountAmount: (data.pricing.discountCents || 0) / 100,
          discountRateValue: data.pricing.discountRate || runtimeConfig.fullLookDiscountRate,
          shippingAmount: (data.pricing.shippingCents || 0) / 100,
          totalAmount: (data.pricing.totalCents || 0) / 100,
        });
      }

      const StripeCtor = await loadStripeJs();
      activeStripeInstance = StripeCtor(data.publishableKey);
      activeStripeElements = activeStripeInstance.elements({
        clientSecret: data.clientSecret,
        appearance: { theme: 'stripe' },
      });
      activePaymentElement = activeStripeElements.create('payment');
      if (stripeMountEl) {
        activePaymentElement.mount(stripeMountEl);
      }
      if (stripeStatusEl) stripeStatusEl.hidden = true;
      if (placeOrderBtnEl) {
        placeOrderBtnEl.disabled = false;
        placeOrderBtnEl.textContent = `Pay ${moneyFmt.format((data.pricing?.totalCents || 0) / 100)}`;
      }
    }

    async function openCheckout() {
      if (entries.length === 0) return;
      const cfg = await loadStoreRuntimeConfig({ force: true });
      const { variantMap } = ensureCatalog();
      const discountRate = cfg.fullLookDiscountRate || getActiveBundleDiscountRate();
      const shippingThreshold = cfg.freeShippingThreshold || FREE_SHIPPING_THRESHOLD;
      const summary = computeCartSummary(
        entries,
        variantMap,
        [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks],
        discountRate
      );
      const shippingProgress = computeFreeShippingProgress(summary.finalTotal, shippingThreshold);
      const shippingCost = shippingProgress.unlocked ? 0 : 18;
      const orderTotal = summary.finalTotal + shippingCost;

      renderCheckoutSummaryRows({
        count: summary.count,
        subtotalAmount: summary.subtotal,
        discountAmount: summary.bundleDiscount,
        discountRateValue: discountRate,
        shippingAmount: shippingCost,
        totalAmount: orderTotal,
      });

      if (checkoutErrorEl) {
        checkoutErrorEl.hidden = true;
        checkoutErrorEl.textContent = '';
      }

      setBagStage('checkout');
      const authUser = AuthStore.getUser();
      const nameInput = document.getElementById('co-name');
      const emailInput = document.getElementById('co-email');
      if (authUser) {
        if (nameInput && !nameInput.value && authUser.fullName) nameInput.value = authUser.fullName;
        if (emailInput && !emailInput.value && authUser.email) emailInput.value = authUser.email;
      }
      if (nameInput) nameInput.focus({ preventScroll: true });

      if (cfg.demoMode) {
        unmountStripeElement();
        activeCheckoutState = { mode: 'demo', demoMode: true };
        if (checkoutModeBadgeEl) {
          checkoutModeBadgeEl.textContent = 'Demo Checkout — No Real Charge';
          checkoutModeBadgeEl.classList.remove('is-live');
        }
        if (checkoutModeCopyEl) {
          checkoutModeCopyEl.textContent =
            'Demo Checkout — No Real Charge. Review your shipping details and submit a sample order safely.';
        }
        if (stripeWrapEl) stripeWrapEl.hidden = true;
        if (placeOrderBtnEl) {
          placeOrderBtnEl.disabled = false;
          placeOrderBtnEl.textContent = 'Place Demo Order — No Real Charge';
        }
        return;
      }

      if (checkoutModeBadgeEl) {
        checkoutModeBadgeEl.textContent = 'Live Checkout · Secured by Stripe';
        checkoutModeBadgeEl.classList.add('is-live');
      }
      if (checkoutModeCopyEl) {
        checkoutModeCopyEl.textContent =
          'Complete your shipping address and encrypted card details below.';
      }

      try {
        await initializeLiveStripeCheckout(summary);
      } catch (err) {
        unmountStripeElement();
        if (stripeWrapEl) stripeWrapEl.hidden = true;
        if (placeOrderBtnEl) {
          placeOrderBtnEl.disabled = true;
          placeOrderBtnEl.textContent = 'Checkout Unavailable';
        }
        if (checkoutErrorEl) {
          checkoutErrorEl.textContent =
            err?.message || 'Live checkout is unavailable. Verify Stripe configuration and database connectivity.';
          checkoutErrorEl.hidden = false;
        }
      }
    }

    function openDrawer(tab = 'bag') {
      if (!dialog) return;
      if (bagStage === 'confirm' && entries.length > 0) {
        bagStage = 'cart';
      }
      switchTab(tab);
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }

    function init() {
      entries = load();
      try {
        ensureCatalog();
      } catch {
        // Defer error until interaction
      }
      updateCounters();

      drawerTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          switchTab(tab.dataset.drawerTab || 'bag');
        });
      });

      WishlistStore.onChange(() => {
        if (dialog && dialog.open && activeTab === 'wishlist') {
          renderWishlist();
        }
      });

      SavedLooksStore.onChange(() => {
        if (dialog && dialog.open && activeTab === 'wishlist') {
          renderWishlist();
        }
      });

      if (openBtn && dialog) {
        openBtn.addEventListener('click', () => {
          try {
            openDrawer('bag');
          } catch (err) {
            showToast(err && err.message ? err.message : 'Unable to open styling bag');
          }
        });
      }

      if (closeBtn && dialog) {
        closeBtn.addEventListener('click', () => dialog.close());
      }

      if (dialog) {
        dialog.addEventListener('click', (e) => {
          if (e.target === dialog) {
            dialog.close();
          }
        });
      }

      if (checkoutBtn) {
        checkoutBtn.addEventListener('click', () => {
          openCheckout();
        });
      }
      if (checkoutBackBtn) {
        checkoutBackBtn.addEventListener('click', () => {
          setBagStage('cart');
          render();
        });
      }
      if (checkoutPanelEl) {
        checkoutPanelEl.addEventListener('submit', async (e) => {
          e.preventDefault();
          const name = (document.getElementById('co-name')?.value || '').trim();
          const email = (document.getElementById('co-email')?.value || '').trim();
          const address = (document.getElementById('co-address')?.value || '').trim();
          const city = (document.getElementById('co-city')?.value || '').trim();
          const postal = (document.getElementById('co-postal')?.value || '').trim();

          if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !address || !city || !postal) {
            if (checkoutErrorEl) {
              checkoutErrorEl.textContent = 'Please complete all shipping fields with a valid email address.';
              checkoutErrorEl.hidden = false;
            }
            return;
          }

          if (checkoutErrorEl) {
            checkoutErrorEl.hidden = true;
            checkoutErrorEl.textContent = '';
          }

          const { variantMap } = ensureCatalog();
          const cfg = await loadStoreRuntimeConfig();
          const summary = computeCartSummary(
            entries,
            variantMap,
            [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks],
            cfg.fullLookDiscountRate || getActiveBundleDiscountRate()
          );

          const receiptLines = entries
            .map((entry) => {
              const found = variantMap.get(entry.id);
              return found ? `${entry.quantity}× ${found.item.name} (${found.variant.o.join('/')})` : '';
            })
            .filter(Boolean);

          // LIVE STRIPE CHECKOUT PATH (never silently falls back to fake orders)
          if (!cfg.demoMode) {
            if (!activeStripeInstance || !activeStripeElements || !activeCheckoutState?.clientSecret) {
              if (checkoutErrorEl) {
                checkoutErrorEl.textContent =
                  'Stripe checkout session is not initialized. Please reload or verify live Stripe keys.';
                checkoutErrorEl.hidden = false;
              }
              return;
            }

            if (placeOrderBtnEl) {
              placeOrderBtnEl.disabled = true;
              placeOrderBtnEl.textContent = 'Confirming Payment…';
            }

            try {
              const result = await activeStripeInstance.confirmPayment({
                elements: activeStripeElements,
                confirmParams: {
                  return_url: window.location.href,
                  receipt_email: email,
                  shipping: {
                    name,
                    address: {
                      line1: address,
                      city,
                      postal_code: postal,
                      country: 'US',
                    },
                  },
                },
                redirect: 'if_required',
              });

              if (result.error) {
                throw new Error(result.error.message || 'Card payment confirmation failed.');
              }

              const status = result.paymentIntent?.status;
              if (status !== 'succeeded' && status !== 'processing' && status !== 'requires_capture') {
                throw new Error(`Payment incomplete (${status || 'unknown'}). Please try another payment method.`);
              }

              const orderNum = activeCheckoutState.orderNumber;
              const totalPaid = (activeCheckoutState.pricing?.totalCents || 0) / 100;

              if (confirmKickerEl) confirmKickerEl.textContent = 'Payment Confirmed';
              if (confirmNumberEl) confirmNumberEl.textContent = `Order #${orderNum}`;
              if (confirmCopyEl) {
                confirmCopyEl.textContent = `Thank you, ${name}. Stripe confirmation sent to ${email} for delivery to ${address}, ${city} ${postal}.`;
              }
              if (confirmReceiptEl) {
                confirmReceiptEl.textContent = '';
                receiptLines.forEach((line) => {
                  const p = document.createElement('div');
                  p.textContent = line;
                  confirmReceiptEl.appendChild(p);
                });
                const totLine = document.createElement('div');
                totLine.className = 'bag-summary-row is-bold';
                const l = document.createElement('span');
                l.textContent = 'Paid Total';
                const v = document.createElement('span');
                v.textContent = moneyFmt.format(totalPaid);
                totLine.appendChild(l);
                totLine.appendChild(v);
                confirmReceiptEl.appendChild(totLine);
              }

              unmountStripeElement();
              activeCheckoutState = null;
              entries = [];
              save();
              updateCounters();
              checkoutPanelEl.reset();
              setBagStage('confirm');
              window.dispatchEvent(new CustomEvent('atelier:order-placed', { detail: { orderNumber: orderNum } }));
              showToast(`Order #${orderNum} paid & confirmed`);
            } catch (err) {
              if (checkoutErrorEl) {
                checkoutErrorEl.textContent = err?.message || 'Unable to confirm payment.';
                checkoutErrorEl.hidden = false;
              }
              if (placeOrderBtnEl) {
                placeOrderBtnEl.disabled = false;
                placeOrderBtnEl.textContent = `Pay ${moneyFmt.format((activeCheckoutState?.pricing?.totalCents || 0) / 100)}`;
              }
            }
            return;
          }

          // DEMO CHECKOUT PATH (DEMO_MODE=true only, explicitly labeled "Demo Checkout — No Real Charge")
          if (placeOrderBtnEl) {
            placeOrderBtnEl.disabled = true;
            placeOrderBtnEl.textContent = 'Recording Demo Order…';
          }

          let orderNum = `ATL-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
          const shippingProgress = computeFreeShippingProgress(
            summary.finalTotal,
            cfg.freeShippingThreshold || FREE_SHIPPING_THRESHOLD
          );
          const shippingCost = shippingProgress.unlocked ? 0 : 18;
          let totalPaid = summary.finalTotal + shippingCost;

          try {
            const primaryLookSlug = summary.matchedLooks?.[0]?.slug || null;
            const demoData = await AuthStore.apiFetch('/api/checkout/create-intent', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                items: entries.map((entry) => ({
                  variantId: entry.id,
                  quantity: entry.quantity,
                  ...(entry.color ? { colorway: entry.color } : {}),
                })),
                ...(primaryLookSlug ? { lookSlug: primaryLookSlug } : {}),
                customer: { name, email, address, city, postal, country: 'US' },
              }),
            });
            if (demoData.orderNumber) orderNum = demoData.orderNumber;
            if (demoData.pricing && Number.isFinite(demoData.pricing.totalCents)) {
              totalPaid = demoData.pricing.totalCents / 100;
            }
          } catch {
            // Safe preview continuation allowed strictly inside DEMO_MODE=true
          }

          if (!AuthStore.isAuthenticated()) {
            try {
              const existingOrders = JSON.parse(localStorage.getItem(ORDERS_STORAGE_KEY) || '[]');
              const orderRecord = {
                orderNum,
                demoMode: true,
                date: new Date().toISOString(),
                customer: { name, email, address, city, postal },
                items: receiptLines,
                total: totalPaid,
              };
              localStorage.setItem(
                ORDERS_STORAGE_KEY,
                JSON.stringify([orderRecord, ...(Array.isArray(existingOrders) ? existingOrders : [])].slice(0, 10))
              );
            } catch {
              // ignore storage errors
            }
          }

          if (confirmKickerEl) confirmKickerEl.textContent = 'Demo Checkout — No Real Charge';
          if (confirmNumberEl) confirmNumberEl.textContent = `Order #${orderNum}`;
          if (confirmCopyEl) {
            confirmCopyEl.textContent = `Preview order for ${name} (${email}) shipping to ${address}, ${city} ${postal}. No payment was charged.`;
          }
          if (confirmReceiptEl) {
            confirmReceiptEl.textContent = '';
            receiptLines.forEach((line) => {
              const p = document.createElement('div');
              p.textContent = line;
              confirmReceiptEl.appendChild(p);
            });
            const totLine = document.createElement('div');
            totLine.className = 'bag-summary-row is-bold';
            const l = document.createElement('span');
            l.textContent = 'Demo Total (No Charge)';
            const v = document.createElement('span');
            v.textContent = moneyFmt.format(totalPaid);
            totLine.appendChild(l);
            totLine.appendChild(v);
            confirmReceiptEl.appendChild(totLine);
          }

          if (placeOrderBtnEl) {
            placeOrderBtnEl.disabled = false;
            placeOrderBtnEl.textContent = 'Place Demo Order — No Real Charge';
          }
          entries = [];
          save();
          updateCounters();
          checkoutPanelEl.reset();
          setBagStage('confirm');
          window.dispatchEvent(new CustomEvent('atelier:order-placed', { detail: { orderNumber: orderNum } }));
          showToast(`Demo order #${orderNum} recorded`);
        });
      }

      if (confirmContinueBtn && dialog) {
        confirmContinueBtn.addEventListener('click', () => {
          setBagStage('cart');
          render();
          dialog.close();
        });
      }

      if (exportBtn) exportBtn.addEventListener('click', exportShortlist);
      if (copyBtn) copyBtn.addEventListener('click', copyShortlist);
      if (clearBtn) clearBtn.addEventListener('click', clearBag);
    }

    return { init, add, showToast, openDrawer, refresh: render };
  })();

  StylingBag.init();

  const SizeGuideModal = (() => {
    const dialog = document.getElementById('size-guide-dialog');
    const closeBtn = document.getElementById('close-size-guide');
    const noteEl = document.getElementById('sg-note');
    const panelEl = document.getElementById('sg-panel');
    const tabs = dialog ? Array.from(dialog.querySelectorAll('[data-sg-tab]')) : [];
    let lastTrigger = null;

    function renderCategory(category) {
      if (!panelEl) return;
      const chart = getSizeGuideChart(category);

      tabs.forEach((tab) => {
        const selected = tab.dataset.sgTab === chart.id;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        if (selected) {
          panelEl.setAttribute('aria-labelledby', tab.id);
        }
      });

      if (noteEl) {
        noteEl.textContent = chart.note;
      }

      panelEl.textContent = '';
      const table = document.createElement('table');
      table.className = 'sg-table';

      const thead = document.createElement('thead');
      const headRow = document.createElement('tr');
      for (const col of chart.columns) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = col;
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (const rowData of chart.rows) {
        const tr = document.createElement('tr');
        rowData.forEach((cell) => {
          const td = document.createElement('td');
          td.textContent = cell;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      panelEl.appendChild(table);
    }

    function open(categoryHint, triggerEl) {
      if (!dialog) return;
      const category = resolveSizeGuideCategory(categoryHint);
      lastTrigger = triggerEl || document.activeElement;
      renderCategory(category);
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      if (closeBtn) {
        closeBtn.focus({ preventScroll: true });
      }
    }

    function close() {
      if (!dialog) return;
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }

    function init() {
      if (!dialog) return;

      tabs.forEach((tab, idx) => {
        tab.addEventListener('click', () => {
          renderCategory(tab.dataset.sgTab);
        });
        tab.addEventListener('keydown', (e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
          e.preventDefault();
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          const nextTab = tabs[(idx + dir + tabs.length) % tabs.length];
          if (nextTab) {
            renderCategory(nextTab.dataset.sgTab);
            nextTab.focus();
          }
        });
      });

      if (closeBtn) {
        closeBtn.addEventListener('click', close);
      }

      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
          close();
        }
      });

      dialog.addEventListener('close', () => {
        if (lastTrigger && typeof lastTrigger.focus === 'function' && lastTrigger.isConnected) {
          lastTrigger.focus({ preventScroll: true });
        }
        lastTrigger = null;
      });
    }

    return { init, open, close };
  })();

  SizeGuideModal.init();

  const QuickViewModal = (() => {
    const dialog = document.getElementById('quick-view-dialog');
    const closeBtn = document.getElementById('close-qv');
    const mainImg = document.getElementById('qv-main-img');
    const thumbsEl = document.getElementById('qv-thumbs');
    const brandEl = document.getElementById('qv-brand');
    const titleEl = document.getElementById('qv-title');
    const priceEl = document.getElementById('qv-price');
    const descEl = document.getElementById('qv-desc');
    const swatchSection = document.getElementById('qv-swatch-section');
    const swatchesEl = document.getElementById('qv-swatches');
    const colorLabelEl = document.getElementById('qv-color-label');
    const swatchNoteEl = document.getElementById('qv-swatch-note');
    const sizeLabelEl = document.getElementById('qv-size-label');
    const guideBtn = document.getElementById('qv-guide-btn');
    const sizesEl = document.getElementById('qv-sizes');
    const addBtn = document.getElementById('qv-add-btn');
    const saveBtn = document.getElementById('qv-save-btn');

    let activeItem = null;
    let selectedVariantId = null;
    let activeColorIdx = 0;
    let lastTrigger = null;
    let addTimer = 0;

    function setMainImage(src, altText, filterCss = '') {
      if (!mainImg) return;
      mainImg.src = src;
      mainImg.style.filter = filterCss || '';
      applyImgFramingClass(mainImg, src);
      mainImg.alt = altText;
      if (thumbsEl) {
        thumbsEl.querySelectorAll('.qv-thumb-btn').forEach((btn) => {
          btn.classList.toggle('is-active', btn.dataset.thumbSrc === src && (btn.dataset.thumbFilter || '') === (filterCss || ''));
        });
      }
    }

    function syncSaveState() {
      if (!saveBtn || !activeItem) return;
      const isSaved = WishlistStore.has(activeItem.id);
      saveBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
      saveBtn.setAttribute('aria-label', isSaved ? `Remove ${activeItem.name} from saved` : `Save ${activeItem.name} to wishlist`);
    }

    function renderItem(item, colorIndex = 0) {
      activeItem = item;
      const swatches = Array.isArray(item.swatches) ? item.swatches : [];
      activeColorIdx = swatches[colorIndex] ? colorIndex : 0;

      const activeSwatch = swatches[activeColorIdx] || null;
      const primarySrc = (activeSwatch && activeSwatch.image) || item.image;
      const primaryFilter = (activeSwatch && activeSwatch.mediaFilter) || '';

      if (brandEl) {
        const gLabel = item.gender === 'women' ? 'Women’s Atelier' : 'Men’s Archive';
        brandEl.textContent = `${gLabel} · ${item.brand || 'Atelier'}`;
      }
      if (titleEl) titleEl.textContent = item.name;
      if (priceEl) priceEl.textContent = moneyFmt.format(item.price);
      if (descEl) descEl.textContent = item.type || 'Curated atelier capsule silhouette engineered bottom-to-top.';
      if (sizeLabelEl) sizeLabelEl.textContent = item.optionLabel || 'Size';

      // Build thumbnails
      if (thumbsEl) {
        thumbsEl.textContent = '';
        const mediaEntries = [{ src: primarySrc, filter: primaryFilter }];
        if (item.hoverImage && !mediaEntries.some((m) => m.src === item.hoverImage && !m.filter)) {
          mediaEntries.push({ src: item.hoverImage, filter: '' });
        }
        for (const sw of swatches) {
          if (sw.image && !mediaEntries.some((m) => m.src === sw.image && m.filter === (sw.mediaFilter || ''))) {
            mediaEntries.push({ src: sw.image, filter: sw.mediaFilter || '' });
          }
        }
        mediaEntries.forEach((m, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `qv-thumb-btn${i === 0 ? ' is-active' : ''}`;
          btn.dataset.thumbSrc = m.src;
          btn.dataset.thumbFilter = m.filter;
          btn.setAttribute('aria-label', `Inspect angle ${i + 1} of ${item.name}`);
          const im = document.createElement('img');
          im.src = m.src;
          if (m.filter) im.style.filter = m.filter;
          applyImgFramingClass(im, m.src);
          im.alt = `${item.name} — angle ${i + 1}`;
          im.setAttribute('aria-hidden', 'true');
          im.width = 56;
          im.height = 70;
          im.referrerPolicy = 'no-referrer';
          btn.appendChild(im);
          btn.addEventListener('click', () => setMainImage(m.src, item.name, m.filter));
          thumbsEl.appendChild(btn);
        });
      }

      setMainImage(primarySrc, item.name, primaryFilter);

      // Swatches
      if (swatchSection && swatchesEl && colorLabelEl) {
        swatchesEl.textContent = '';
        if (swatches.length > 0) {
          swatchSection.hidden = false;
          colorLabelEl.textContent = activeSwatch ? activeSwatch.name : '';
          if (swatchNoteEl) {
            swatchNoteEl.hidden = !(activeSwatch && activeSwatch.isColorPreview);
            swatchNoteEl.textContent = activeSwatch && activeSwatch.isColorPreview ? 'Tonal colorway preview on garment silhouette' : '';
          }
          swatches.forEach((sw, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `sf-swatch-btn${idx === activeColorIdx ? ' is-active' : ''}`;
            btn.style.backgroundColor = sw.hex;
            btn.setAttribute('aria-label', `Select colorway ${sw.name}`);
            btn.setAttribute('aria-pressed', idx === activeColorIdx ? 'true' : 'false');
            btn.addEventListener('click', () => {
              activeColorIdx = idx;
              colorLabelEl.textContent = sw.name;
              if (swatchNoteEl) {
                swatchNoteEl.hidden = !sw.isColorPreview;
                swatchNoteEl.textContent = sw.isColorPreview ? 'Tonal colorway preview on garment silhouette' : '';
              }
              swatchesEl.querySelectorAll('.sf-swatch-btn').forEach((b, bi) => {
                b.classList.toggle('is-active', bi === idx);
                b.setAttribute('aria-pressed', bi === idx ? 'true' : 'false');
              });
              if (sw.image) setMainImage(sw.image, `${item.name} in ${sw.name}`, sw.mediaFilter || '');
            });
            swatchesEl.appendChild(btn);
          });
        } else {
          swatchSection.hidden = true;
        }
      }

      // Sizes
      if (sizesEl) {
        sizesEl.textContent = '';
        const avail = item.variants.filter((v) => v.a);
        const defVar = avail[Math.floor(avail.length / 2)] || avail[0] || item.variants[0];
        selectedVariantId = defVar ? defVar.id : null;

        item.variants.forEach((v) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `qv-size-pill${v.id === selectedVariantId ? ' is-active' : ''}`;
          btn.disabled = !v.a;
          btn.textContent = v.o.join(' / ');
          btn.setAttribute('aria-pressed', v.id === selectedVariantId ? 'true' : 'false');
          btn.addEventListener('click', () => {
            selectedVariantId = v.id;
            sizesEl.querySelectorAll('.qv-size-pill').forEach((b) => {
              const isMatch = b === btn;
              b.classList.toggle('is-active', isMatch);
              b.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
            });
          });
          sizesEl.appendChild(btn);
        });
      }

      if (addBtn) {
        addBtn.textContent = 'Add to Bag';
        addBtn.disabled = !selectedVariantId;
      }

      const pdpLinkEl = document.getElementById('qv-pdp-link');
      if (pdpLinkEl) {
        pdpLinkEl.href = `/products/${encodeURIComponent(item.id)}`;
        pdpLinkEl.onclick = (e) => {
          if (window.__atelierBridge && typeof window.__atelierBridge.navigate === 'function') {
            e.preventDefault();
            close();
            window.__atelierBridge.navigate(`/products/${encodeURIComponent(item.id)}`);
          }
        };
      }
      syncSaveState();
    }

    function open(itemId, { colorIndex = 0, triggerEl = null } = {}) {
      if (!dialog) return;
      const item = ITEM_BY_ID.get(itemId);
      if (!item) return;
      lastTrigger = triggerEl || document.activeElement;
      renderItem(item, colorIndex);
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
      if (closeBtn) {
        closeBtn.focus({ preventScroll: true });
      }
    }

    function close() {
      if (!dialog) return;
      if (typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }

    function init() {
      if (!dialog) return;

      if (closeBtn) closeBtn.addEventListener('click', close);

      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) close();
      });

      dialog.addEventListener('close', () => {
        if (lastTrigger && typeof lastTrigger.focus === 'function' && lastTrigger.isConnected) {
          lastTrigger.focus({ preventScroll: true });
        }
        lastTrigger = null;
      });

      if (guideBtn) {
        guideBtn.addEventListener('click', () => {
          if (!activeItem) return;
          const trigger = lastTrigger;
          lastTrigger = null;
          close();
          SizeGuideModal.open(activeItem.sizeGuide || 'apparel', trigger);
        });
      }

      if (saveBtn) {
        saveBtn.addEventListener('click', () => {
          if (!activeItem) return;
          const added = WishlistStore.toggle(activeItem.id);
          syncSaveState();
          StylingBag.showToast(added ? 'Piece saved to wishlist' : 'Removed from saved');
        });
      }

      if (addBtn) {
        addBtn.addEventListener('click', () => {
          if (!activeItem || !Number.isSafeInteger(selectedVariantId)) return;
          const colorName =
            Array.isArray(activeItem.swatches) && activeItem.swatches[activeColorIdx]
              ? activeItem.swatches[activeColorIdx].name
              : '';
          StylingBag.add([{ id: selectedVariantId, quantity: 1, color: colorName }]);
          addBtn.textContent = 'Added to Bag ✓';
          if (addTimer) clearTimeout(addTimer);
          addTimer = window.setTimeout(() => {
            if (addBtn) addBtn.textContent = 'Add to Bag';
            addTimer = 0;
          }, 1500);
        });
      }

      WishlistStore.onChange(syncSaveState);
    }

    return { init, open, close };
  })();

  QuickViewModal.init();

  const AnnouncementBar = (() => {
    let messages = getAnnouncementMessages(activeThemePreset);

    const barEl = document.getElementById('announcement-bar');
    const textEl = document.getElementById('ann-text');
    const prevBtn = document.getElementById('ann-prev');
    const nextBtn = document.getElementById('ann-next');
    const pauseBtn = document.getElementById('ann-pause');
    const closeBtn = document.getElementById('ann-close');
    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = 0;
    let timer = 0;
    let userPaused = reduceMotionQuery.matches;

    function syncPauseUi() {
      if (!pauseBtn) return;
      pauseBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
      pauseBtn.setAttribute('aria-label', userPaused ? 'Resume rotating announcements' : 'Pause rotating announcements');
      pauseBtn.classList.toggle('is-paused', userPaused);
    }

    function show(nextIdx) {
      if (!messages.length) return;
      index = ((nextIdx % messages.length) + messages.length) % messages.length;
      if (textEl) {
        textEl.textContent = messages[index];
      }
    }

    function setMessages(nextMessages) {
      if (Array.isArray(nextMessages) && nextMessages.length > 0) {
        messages = nextMessages.slice();
        show(0);
        startAuto();
      }
    }

    function stopAuto() {
      if (timer) {
        clearInterval(timer);
        timer = 0;
      }
    }

    function startAuto() {
      stopAuto();
      if (userPaused || reduceMotionQuery.matches || !barEl || barEl.hidden) return;
      timer = window.setInterval(() => show(index + 1), 4500);
    }

    function init() {
      if (!barEl) return;
      show(0);
      syncPauseUi();
      startAuto();

      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          show(index - 1);
          startAuto();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          show(index + 1);
          startAuto();
        });
      }
      if (pauseBtn) {
        pauseBtn.addEventListener('click', () => {
          userPaused = !userPaused;
          syncPauseUi();
          if (userPaused) stopAuto();
          else startAuto();
        });
      }
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          stopAuto();
          barEl.hidden = true;
          const rw = document.getElementById('runway');
          if (rw && typeof rw._measure === 'function') {
            rw._measure();
          }
        });
      }
      barEl.addEventListener('mouseenter', stopAuto);
      barEl.addEventListener('mouseleave', startAuto);
      barEl.addEventListener('focusin', stopAuto);
      barEl.addEventListener('focusout', (e) => {
        if (!barEl.contains(e.relatedTarget)) startAuto();
      });
    }

    return { init, setMessages };
  })();

  AnnouncementBar.init();

  const MobileNavDrawer = (() => {
    const openBtn = document.getElementById('open-mobile-nav');
    const closeBtn = document.getElementById('close-mobile-nav');
    const drawer = document.getElementById('mobile-nav-drawer');

    function close() {
      if (drawer && drawer.open) drawer.close();
      if (openBtn) openBtn.setAttribute('aria-expanded', 'false');
    }

    function init() {
      if (!openBtn || !drawer) return;
      openBtn.addEventListener('click', () => {
        if (!drawer.open) {
          drawer.showModal();
          openBtn.setAttribute('aria-expanded', 'true');
        }
      });
      if (closeBtn) {
        closeBtn.addEventListener('click', close);
      }
      drawer.addEventListener('click', (e) => {
        if (e.target === drawer || e.target.closest('[data-mobile-nav-link]')) {
          close();
        }
      });
      drawer.addEventListener('close', () => {
        openBtn.setAttribute('aria-expanded', 'false');
      });
    }

    return { init };
  })();

  MobileNavDrawer.init();

  class RunwaySection extends HTMLElement {
    connectedCallback() {
      if (this._initialized) return;
      this._initialized = true;

      const N_LOOKS = 6;
      const BODY_COUNT = N_LOOKS * Math.ceil(8 / N_LOOKS); // 12
      const K = 95;
      const C = 2 * Math.sqrt(K); // ~19.4936

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

      this.classList.add('rw--js');
      if (reduceMotion) {
        this.classList.add('is-revealed');
      }

      this._stage = this.querySelector('[data-rw-stage]');
      this._actorsEl = this.querySelector('[data-rw-actors]');
      this._heroesEl = this.querySelector('[data-rw-heroes]');
      this._ticksWrap = this.querySelector('[data-rw-ticks]');
      this._panelsWrap = this.querySelector('[data-rw-panels]');
      this._cursorEl = this.querySelector('[data-rw-cursor]');
      this._liveEl = this.querySelector('[data-rw-live]');
      this._piecesEl = this.querySelector('[data-rw-pieces]');
      this._autoBtn = this.querySelector('[data-rw-auto]');
      this._gradeBar = this.querySelector('[data-rw-grade-bar]');
      this._panelEl = this.querySelector('.rw__panel');
      this._lbEl = this.querySelector('[data-rw-lb]');
      this._lbStage = this.querySelector('[data-rw-lb-stage]');
      this._lbKicker = this.querySelector('[data-rw-lb-kicker]');
      this._lbName = this.querySelector('[data-rw-lb-name]');
      this._pinHint = this.querySelector('[data-rw-pin-hint]');
      this._pinHintClose = this.querySelector('[data-rw-pin-hint-close]');
      this._genderBtns = Array.from(document.querySelectorAll('[data-rw-gender]'));

      if (this._pinHint) {
        try {
          if (localStorage.getItem(PIN_HINT_STORAGE_KEY) === '1') {
            this._pinHint.hidden = true;
          }
        } catch {
          // ignore
        }
        if (this._pinHintClose) {
          this._pinHintClose.addEventListener('click', () => this._dismissPinHint());
        }
      }

      // Custom cursor only on desktop with fine hover
      if (!fineHover) {
        if (this._cursorEl) this._cursorEl.remove();
        this._cursorEl = null;
      } else {
        this.classList.add('rw--cursor');
      }

      // State
      this._index = 0;
      this._target = 0;
      this._cur = reduceMotion ? 0 : -1.15;
      this._vel = 0;
      this._still = false;
      this._visible = true;
      this._playing = false;
      this._engaged = false;
      this._panelHover = false;
      this._zoomed = false;
      this._dragging = false;
      this._suppressClickUntil = 0;
      this._wheelAcc = 0;
      this._wheelLockUntil = 0;
      this._rafId = 0;
      this._lastTime = 0;
      this._autoTimer = 0;
      this._lbTimer = 0;
      this._resizeTimer = 0;
      this._latchedW = window.innerWidth;
      this._latchedVH = window.innerHeight;
      this._W = 0;
      this._H = 0;
      this._unit = 300;
      this._fs = 1.08;
      this._isPhone = window.innerWidth <= 749;
      this._reduceMotion = reduceMotion;
      this._K = K;
      this._C = C;
      this._N = BODY_COUNT;
      this._N_LOOKS = N_LOOKS;

      this._ticks = [];
      this._panels = [];
      this._heroes = [];
      this._bodies = [];

      // Sheet host for mobile
      this._sheetHost = null;
      this._activeSheetCard = null;
      this._sheetTrigger = null;

      // Cursor inertia state
      this._cx = 0;
      this._cy = 0;
      this._ctx = 0;
      this._cty = 0;
      this._cOn = false;
      this._cRaf = 0;

      // Route / Query initial resolution
      const initialRoute = parseRoute(window.location.pathname, window.location.search);
      let savedGender = 'women';
      try {
        savedGender = resolveGender(localStorage.getItem(GENDER_STORAGE_KEY));
      } catch {
        savedGender = 'women';
      }
      let initialLookIdx = 0;
      if (initialRoute.view === 'look' && initialRoute.slug) {
        const allLooks = [...CATALOG_DATA.womenLooks, ...CATALOG_DATA.looks];
        const foundLook = allLooks.find((lk) => getLookSlug(lk) === initialRoute.slug);
        if (foundLook) {
          savedGender = resolveGender(foundLook.gender);
          const gLooks = getLooksByGender(savedGender);
          const idxInGender = gLooks.indexOf(foundLook);
          if (idxInGender >= 0) initialLookIdx = idxInGender;
        }
      } else {
        if (initialRoute.gender) savedGender = resolveGender(initialRoute.gender);
        if (Number.isInteger(initialRoute.lookIdx)) initialLookIdx = initialRoute.lookIdx;
      }
      this._gender = savedGender;

      let savedGrade = DEFAULT_GRADE;
      try {
        savedGrade = initialRoute.grade
          ? resolveLookGrade(initialRoute.grade)
          : resolveLookGrade(localStorage.getItem(GRADE_STORAGE_KEY));
      } catch {
        savedGrade = DEFAULT_GRADE;
      }
      this._grade = savedGrade;

      this._cleanups = [];
      applyThemePresetTokens(activeThemePreset);
      this._initGradeBar();
      this._setGrade(this._grade, false);
      this._buildGenderViews(this._gender, true);
      this._setupListeners();

      // Initial measure & look setup (silent)
      this._measure();
      this._index = initialLookIdx;
      this._target = initialLookIdx;
      this._cur = initialLookIdx;
      this._setIndex(initialLookIdx, true);
      this._kick();

      // Reveal observer
      if (!reduceMotion && 'IntersectionObserver' in window) {
        const revObs = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              revObs.disconnect();
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  this.classList.add('is-revealed');
                });
              });
            }
          },
          { threshold: 0, rootMargin: '0px 0px -22% 0px' }
        );
        revObs.observe(this);
        this._cleanups.push(() => revObs.disconnect());
      } else {
        this.classList.add('is-revealed');
      }

      // Visibility observer
      if ('IntersectionObserver' in window) {
        const visObs = new IntersectionObserver(
          (entries) => {
            this._visible = entries[0] ? entries[0].isIntersecting : true;
            if (this._visible) {
              this._kick();
            }
          },
          { threshold: 0 }
        );
        visObs.observe(this);
        this._cleanups.push(() => visObs.disconnect());
      }

      // ResizeObserver on stage
      if ('ResizeObserver' in window && this._stage) {
        const ro = new ResizeObserver(() => this._measure());
        ro.observe(this._stage);
        this._cleanups.push(() => ro.disconnect());
      }

      // Autoplay start
      if (this.dataset.autoplay === 'true' && !reduceMotion) {
        this._play(true);
      }

      // Quietly prewarm initial active + flanking looks for the alternate gender edition
      const warmTimer = window.setTimeout(() => {
        this._prewarmGender(this._gender === 'women' ? 'men' : 'women');
      }, 250);
      this._cleanups.push(() => window.clearTimeout(warmTimer));
    }

    disconnectedCallback() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      if (this._cRaf) cancelAnimationFrame(this._cRaf);
      if (this._autoTimer) clearTimeout(this._autoTimer);
      if (this._lbTimer) clearTimeout(this._lbTimer);
      if (this._resizeTimer) clearTimeout(this._resizeTimer);
      this._closeMobileSheet(false);
      for (const fn of this._cleanups) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
      this._cleanups = [];
    }

    goToLook(index, instant = false) {
      const idx = ((Math.round(index) % this._N_LOOKS) + this._N_LOOKS) % this._N_LOOKS;
      if (instant) {
        this._target = idx;
        this._cur = idx;
        this._vel = 0;
        this._setIndex(idx, true);
        this._kick();
      } else {
        this._go(idx);
      }
    }

    getState() {
      return {
        gender: this._gender,
        lookIdx: this._index,
        grade: this._grade,
      };
    }

    setGrade(gradeId) {
      this._setGrade(gradeId, true);
    }

    setGender(gender) {
      const next = resolveGender(gender);
      if (next !== this._gender) {
        this._setGender(next, true);
      } else {
        this._syncGenderButtons();
      }
    }

    _syncGenderButtons() {
      if (!this._genderBtns) return;
      this._genderBtns.forEach((btn) => {
        const active = btn.dataset.rwGender === this._gender;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', active ? 'true' : 'false');
      });
    }

    _emitStateChange() {
      window.dispatchEvent(
        new CustomEvent('atelier:runway-state', {
          detail: { gender: this._gender, lookIdx: this._index, grade: this._grade },
        })
      );
    }

    _setGender(gender, announce = true) {
      const resolved = resolveGender(gender);
      if (resolved === this._gender && this._panels.length > 0) return;

      if (this._zoomed) this._closeZoom();
      if (this._activeSheetCard) this._closeMobileSheet(false);

      this._gender = resolved;
      try {
        localStorage.setItem(GENDER_STORAGE_KEY, resolved);
      } catch {
        // ignore
      }

      this._target = 0;
      this._cur = 0;
      this._vel = 0;
      this._index = 0;

      this._buildGenderViews(resolved, false);
      this._measure();
      this._setIndex(0, false);
      this._setStill(true);
      this._renderAll();
      this._kick();
      this._emitStateChange();

      if (announce) {
        window.dispatchEvent(new CustomEvent('atelier:genderchange', { detail: { gender: resolved } }));
      }

      if (announce && this._liveEl) {
        const label = resolved === 'women' ? 'Women’s Tailoring' : 'Men’s Archive';
        this._liveEl.textContent = `Switched runway to ${label} — Look 01`;
      }
    }

    _dismissPinHint() {
      if (!this._pinHint || this._pinHint.hidden) return;
      this._pinHint.hidden = true;
      try {
        localStorage.setItem(PIN_HINT_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
    }

    _initGradeBar() {
      const gradeContainers = Array.from(document.querySelectorAll('[data-rw-grade-bar], [data-rw-grade-group]'));
      for (const container of gradeContainers) {
        const isHero = container.hasAttribute('data-rw-grade-bar');
        container.textContent = '';
        for (const preset of LOOK_GRADES) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = isHero ? 'rw__grade-btn' : 'studio-option-btn';
          btn.dataset.rwGrade = preset.id;
          btn.title = preset.description;
          btn.textContent = preset.label;
          btn.setAttribute('aria-pressed', preset.id === this._grade ? 'true' : 'false');
          if (preset.id === this._grade) btn.classList.add('is-active');
          if (!isHero) {
            btn.addEventListener('click', () => {
              this._engage();
              this._setGrade(preset.id, true);
            });
          }
          container.appendChild(btn);
        }
      }
    }

    _setGrade(gradeId, announce = true) {
      const preset = getLookGradePreset(gradeId);
      this._grade = preset.id;
      try {
        localStorage.setItem(GRADE_STORAGE_KEY, preset.id);
      } catch {
        // ignore
      }
      const stageBg =
        (activeThemePreset && activeThemePreset.tokens && activeThemePreset.tokens['--rw-c-stage']) ||
        preset.stageBg ||
        '#ffffff';
      this.style.setProperty('--rw-stage-filter', preset.cssFilter || 'none');
      this.style.setProperty('--rw-c-stage', stageBg);
      document.querySelectorAll('[data-rw-grade]').forEach((btn) => {
        const active = btn.dataset.rwGrade === preset.id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (announce && this._liveEl) {
        this._liveEl.textContent = `Lighting preset: ${preset.label} — ${preset.description}`;
      }
      if (announce) this._emitStateChange();
    }

    _prewarmGender(gender) {
      const looks = getLooksByGender(gender);
      if (!looks || looks.length === 0) return;
      const urls = new Set();
      [0, 1, looks.length - 1].forEach((idx) => {
        const lk = looks[idx];
        if (!lk) return;
        if (lk.thumbImage) urls.add(lk.thumbImage);
        if (idx === 0 && lk.image) urls.add(lk.image);
      });
      urls.forEach((src) => {
        const probe = new Image();
        probe.referrerPolicy = 'no-referrer';
        probe.decoding = 'async';
        probe.src = src;
      });
    }

    _initDecodeImg(img) {
      const done = () => {
        if (img.naturalWidth > 0) {
          img.classList.add('is-decoded');
          this._renderAll();
        }
      };
      if (img.complete && img.naturalWidth > 0) {
        done();
        return;
      }
      img.addEventListener(
        'load',
        () => {
          done();
        },
        { once: true }
      );
      img.addEventListener('error', done, { once: true });
    }

    _createAddSvg(className, viewBox, pathD) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', className);
      svg.setAttribute('width', '15');
      svg.setAttribute('height', '15');
      svg.setAttribute('viewBox', viewBox);
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.4');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathD);
      svg.appendChild(path);
      return svg;
    }

    _buildGenderViews(gender, initialBuild = false) {
      const looks = getLooksByGender(gender);
      const pinSpecs = getPinSpecsByGender(gender);
      this.classList.toggle('rw--gender-women', gender === 'women');
      this._syncGenderButtons();

      // 1. Rebuild actors (models + clones)
      if (this._actorsEl) {
        this._actorsEl.textContent = '';
        const makeModelNode = (look, idx, isClone) => {
          const model = document.createElement('div');
          model.className = 'rw__model';
          model.setAttribute('data-rw-model', '');
          model.dataset.index = String(idx);
          model.setAttribute('aria-hidden', 'true');
          if (isClone) model.setAttribute('data-rw-clone', '');

          const shadow = document.createElement('span');
          shadow.className = 'rw__shadow';
          model.appendChild(shadow);

          const figure = document.createElement('div');
          figure.className = 'rw__figure';
          figure.style.setProperty('--rw-ar', '0.5625');

          const art = document.createElement('div');
          art.className = 'rw__art';

          const img = document.createElement('img');
          img.src = look.thumbImage || look.image;
          img.alt = look.name;
          img.width = 1100;
          img.height = 1956;
          img.draggable = false;
          img.referrerPolicy = 'no-referrer';
          img.loading = 'eager';
          img.decoding = 'async';
          img.setAttribute('data-model-image', '');
          art.appendChild(img);

          const hit = document.createElement('button');
          hit.type = 'button';
          hit.className = 'rw__hit';
          hit.dataset.rwGo = String(idx);
          hit.setAttribute('aria-label', `Look ${idx + 1}: ${look.name}`);
          hit.tabIndex = -1;
          art.appendChild(hit);

          figure.appendChild(art);
          model.appendChild(figure);
          return model;
        };

        for (let a = 0; a < this._N; a++) {
          const idx = a % looks.length;
          const isClone = a >= looks.length;
          this._actorsEl.appendChild(makeModelNode(looks[idx], idx, isClone));
        }

        const startOffset = initialBuild && !this._reduceMotion ? 1.15 : 0;
        const allBodies = Array.from(this._actorsEl.querySelectorAll('[data-rw-model]'));
        this._bodies = allBodies.map((el, a) => ({
          el,
          hit: el.querySelector('.rw__hit'),
          lookIdx: a % this._N_LOOKS,
          w: 0,
          lastBlur: '',
          x: a + startOffset,
          g: a + startOffset,
          v: 0,
          trip: false,
          from: a + startOffset,
          lastGoal: a,
        }));
      }

      // 2. Rebuild heroes + pins
      if (this._heroesEl) {
        this._heroesEl.textContent = '';
        looks.forEach((look, idx) => {
          const hero = document.createElement('div');
          hero.className = `rw__hero${idx === 0 ? ' is-on' : ''}`;
          hero.setAttribute('data-rw-hero', '');
          hero.dataset.index = String(idx);
          hero.dataset.name = look.name;
          hero.dataset.label = `Look 0${idx + 1}: ${look.name}`;
          hero.dataset.probe = look.thumbImage || look.image;
          if (idx > 0) hero.setAttribute('aria-hidden', 'true');

          const shadow = document.createElement('span');
          shadow.className = 'rw__shadow';
          hero.appendChild(shadow);

          const figure = document.createElement('div');
          figure.className = 'rw__figure rw__morph';
          figure.style.setProperty('--rw-ar', '0.5625');

          const art = document.createElement('div');
          art.className = 'rw__art';

          const img = document.createElement('img');
          img.src = look.image;
          img.alt = look.name;
          img.width = 1100;
          img.height = 1956;
          const isImmediateEdge = idx === 0 || idx === 1 || idx === looks.length - 1;
          img.loading = isImmediateEdge ? 'eager' : 'lazy';
          img.decoding = idx === 0 ? 'sync' : 'async';
          if (idx === 0) img.fetchPriority = 'high';
          img.referrerPolicy = 'no-referrer';
          img.setAttribute('data-model-image', '');
          art.appendChild(img);

          const zoomBtn = document.createElement('button');
          zoomBtn.type = 'button';
          zoomBtn.className = 'rw__zoom';
          zoomBtn.setAttribute('data-rw-zoom', '');
          zoomBtn.setAttribute('aria-label', `Inspect full screen look: ${look.name}`);
          zoomBtn.tabIndex = idx === 0 ? 0 : -1;
          art.appendChild(zoomBtn);

          const pinsWrap = document.createElement('div');
          pinsWrap.className = 'rw__pins';

          const pins = pinSpecs[idx] || [];
          pins.forEach((pinSpec, pi) => {
            const item = ITEM_BY_ID.get(pinSpec.id);
            const pin = document.createElement('button');
            pin.type = 'button';
            pin.className = 'rw__pin';
            pin.dataset.rwPin = String(pinSpec.num);
            pin.style.left = `${pinSpec.x}%`;
            pin.style.top = `${pinSpec.y}%`;
            pin.style.setProperty('--pi', String(pi + 1));
            pin.dataset.tip = item ? `0${pinSpec.num} · ${item.name}` : `Piece 0${pinSpec.num}`;
            pin.setAttribute('aria-pressed', 'false');
            pin.setAttribute('aria-label', item ? `Highlight ${item.name}` : `Highlight piece ${pinSpec.num}`);

            const dot = document.createElement('span');
            dot.className = 'rw__pin-dot';
            dot.textContent = String(pinSpec.num);
            pin.appendChild(dot);

            pinsWrap.appendChild(pin);
          });

          art.appendChild(pinsWrap);
          figure.appendChild(art);
          hero.appendChild(figure);
          this._heroesEl.appendChild(hero);
        });
        this._heroes = Array.from(this._heroesEl.querySelectorAll('[data-rw-hero]'));
      }

      // 3. Rebuild ticks
      if (this._ticksWrap) {
        this._ticksWrap.textContent = '';
        looks.forEach((look, idx) => {
          const tick = document.createElement('button');
          tick.type = 'button';
          tick.className = 'rw__tick';
          tick.dataset.rwTick = String(idx);
          tick.setAttribute('aria-current', idx === 0 ? 'true' : 'false');

          const bar = document.createElement('span');
          bar.className = 'rw__tick-bar';
          tick.appendChild(bar);

          const label = document.createElement('span');
          label.className = 'rw__tick-label';
          label.textContent = `0${idx + 1} `;

          const nameSpan = document.createElement('span');
          nameSpan.className = 'rw__tick-name';
          nameSpan.textContent = look.name;
          label.appendChild(nameSpan);

          tick.appendChild(label);
          this._ticksWrap.appendChild(tick);
        });
        this._ticks = Array.from(this._ticksWrap.querySelectorAll('[data-rw-tick]'));
      }

      // 4. Rebuild panels
      if (this._panelsWrap) {
        this._panelsWrap.textContent = '';
        looks.forEach((look, li) => {
          const panel = document.createElement('div');
          panel.className = 'rw__look-panel';
          panel.dataset.rwPanel = String(li);
          if (li !== 0) panel.hidden = true;

          const countSpan = document.createElement('span');
          countSpan.hidden = true;
          countSpan.setAttribute('data-rw-pieces-text', '');
          countSpan.textContent = `${look.products.length} pieces`;
          panel.appendChild(countSpan);

          const mhead = document.createElement('div');
          mhead.className = 'rw__mhead';
          const eyebrow = document.createElement('span');
          eyebrow.className = 'rw__eyebrow';
          eyebrow.textContent = `Look 0${li + 1} · ${gender === 'women' ? 'Women' : 'Men'}`;
          const mtitle = document.createElement('h3');
          mtitle.className = 'rw__mtitle';
          mtitle.textContent = look.name;
          const mFitNote = document.createElement('p');
          mFitNote.className = 'rw__fit-note';
          mFitNote.textContent =
            gender === 'women'
              ? 'Model is 5’9” · wears S / Waist 26 / EU 39'
              : 'Model is 6’1” · wears M / Waist 30 / EU 42';
          mhead.appendChild(eyebrow);
          mhead.appendChild(mtitle);
          mhead.appendChild(mFitNote);
          panel.appendChild(mhead);

          const desktopFitNote = document.createElement('p');
          desktopFitNote.className = 'rw__fit-note rw__fit-note--panel';
          desktopFitNote.textContent =
            gender === 'women'
              ? 'Model is 5’9” · wears Size S / Waist 26 / EU 39'
              : 'Model is 6’1” · wears Size M / Waist 30 / EU 42';
          panel.appendChild(desktopFitNote);

          const itemsList = document.createElement('ul');
          itemsList.className = 'rw__items';

          look.products.forEach((prodId, ii) => {
            const item = ITEM_BY_ID.get(prodId);
            if (!item) return;

            const liEl = document.createElement('li');
            liEl.className = 'rw__item';
            liEl.dataset.rwCard = String(ii + 1);
            liEl.dataset.prodId = item.id;
            liEl.dataset.title = item.name;
            liEl.dataset.defaultColor =
              Array.isArray(item.swatches) && item.swatches[0] ? item.swatches[0].name : '';
            liEl.style.setProperty('--i', String(ii + 1));

            const media = document.createElement('div');
            media.className = 'rw__media';

            const pImg = document.createElement('img');
            pImg.src = item.image;
            applyImgFramingClass(pImg, item.image);
            pImg.alt = item.name;
            pImg.width = 160;
            pImg.height = 200;
            pImg.loading = 'lazy';
            pImg.decoding = 'async';
            pImg.referrerPolicy = 'no-referrer';
            media.appendChild(pImg);

            const numBadge = document.createElement('span');
            numBadge.className = 'rw__num';
            numBadge.textContent = String(ii + 1);
            media.appendChild(numBadge);

            if (ii === look.products.length - 1) {
              const tag = document.createElement('span');
              tag.className = 'rw__tag';
              const tagText = document.createElement('span');
              tagText.className = 'rw__tag-text';
              tagText.textContent = 'Hero';
              tag.appendChild(tagText);
              media.appendChild(tag);
            }

            liEl.appendChild(media);

            const info = document.createElement('div');
            info.className = 'rw__info';

            const typeSpan = document.createElement('span');
            typeSpan.className = 'rw__type';
            typeSpan.textContent = item.brand || item.type || 'Atelier';

            const nameLink = document.createElement('button');
            nameLink.type = 'button';
            nameLink.className = 'rw__name';
            nameLink.style.border = '0';
            nameLink.style.background = 'transparent';
            nameLink.style.padding = '0';
            nameLink.style.textAlign = 'left';
            nameLink.style.cursor = 'pointer';
            nameLink.textContent = item.name;
            nameLink.addEventListener('click', () => {
              this._engage();
              QuickViewModal.open(item.id, { triggerEl: nameLink });
            });

            const priceRow = document.createElement('div');
            priceRow.className = 'rw__price-row';

            const priceDiv = document.createElement('div');
            priceDiv.className = 'rw__price';
            priceDiv.textContent = moneyFmt.format(item.price);

            const inlineSizeBtn = document.createElement('button');
            inlineSizeBtn.type = 'button';
            inlineSizeBtn.className = 'rw__size-inline';
            inlineSizeBtn.setAttribute('data-rw-add', '');
            inlineSizeBtn.setAttribute('aria-label', `Edit size for ${item.name}`);
            inlineSizeBtn.textContent = 'Size';

            priceRow.appendChild(priceDiv);
            priceRow.appendChild(inlineSizeBtn);

            info.appendChild(typeSpan);
            info.appendChild(nameLink);
            info.appendChild(priceRow);
            liEl.appendChild(info);

            const addBtn = document.createElement('button');
            addBtn.type = 'button';
            addBtn.className = 'rw__add';
            addBtn.setAttribute('data-rw-add', '');
            addBtn.setAttribute('aria-expanded', 'false');
            addBtn.setAttribute('aria-label', `Choose size and add ${item.name}`);
            addBtn.dataset.addedLabel = `${item.name} added to bag`;

            addBtn.appendChild(this._createAddSvg('rw__plus', '0 0 16 16', 'M8 2.5v11M2.5 8h11'));
            addBtn.appendChild(this._createAddSvg('rw__check', '0 0 16 16', 'M3 8.5l3.5 3.5L13 4.5'));
            addBtn.appendChild(
              this._createAddSvg('rw__spin', '0 0 16 16', 'M8 2a6 6 0 1 1-4.24 1.76')
            );
            liEl.appendChild(addBtn);

            // Inline / mobile sheet picker
            const picker = document.createElement('div');
            picker.className = 'rw__picker';
            picker.setAttribute('data-rw-picker', '');
            picker.dataset.prodId = item.id;
            picker.hidden = true;

            const pickerHead = document.createElement('div');
            pickerHead.className = 'rw__picker-head';
            const pickerThumb = document.createElement('img');
            pickerThumb.className = 'rw__picker-thumb';
            pickerThumb.src = item.image;
            applyImgFramingClass(pickerThumb, item.image);
            pickerThumb.alt = `${item.name} — fit preview`;
            pickerThumb.width = 48;
            pickerThumb.height = 60;
            pickerThumb.loading = 'lazy';
            pickerThumb.decoding = 'async';
            pickerThumb.referrerPolicy = 'no-referrer';
            const pickerMeta = document.createElement('div');
            pickerMeta.className = 'rw__picker-meta';
            const pickerTitle = document.createElement('span');
            pickerTitle.className = 'rw__picker-title';
            pickerTitle.textContent = item.name;
            const pickerPrice = document.createElement('span');
            pickerPrice.className = 'rw__picker-price';
            pickerPrice.textContent = moneyFmt.format(item.price);
            const pickerFit = document.createElement('span');
            pickerFit.className = 'rw__picker-fit';
            pickerFit.textContent = item.fitNote || item.fabric || '';
            const pickerQv = document.createElement('button');
            pickerQv.type = 'button';
            pickerQv.className = 'rw__picker-qv';
            pickerQv.textContent = 'Full details & fit';
            pickerQv.addEventListener('click', () => {
              this._engage();
              QuickViewModal.open(item.id, { triggerEl: pickerQv });
            });
            pickerMeta.appendChild(pickerTitle);
            pickerMeta.appendChild(pickerPrice);
            if (pickerFit.textContent) pickerMeta.appendChild(pickerFit);
            pickerMeta.appendChild(pickerQv);

            const pickClose = document.createElement('button');
            pickClose.type = 'button';
            pickClose.className = 'rw__picker-close';
            pickClose.setAttribute('data-rw-pick-close', '');
            pickClose.setAttribute('aria-label', 'Close size picker');
            pickClose.textContent = '×';
            pickerHead.appendChild(pickerThumb);
            pickerHead.appendChild(pickerMeta);
            pickerHead.appendChild(pickClose);
            picker.appendChild(pickerHead);

            const fs = document.createElement('fieldset');
            fs.className = 'rw__opt';
            const optHead = document.createElement('div');
            optHead.className = 'rw__opt-head';
            const optLabel = document.createElement('span');
            optLabel.className = 'rw__opt-label';
            optLabel.textContent = item.optionLabel || 'Size';
            const sgBtn = document.createElement('button');
            sgBtn.type = 'button';
            sgBtn.className = 'rw__size-guide-btn';
            sgBtn.dataset.rwSizeGuide = item.sizeGuide || 'apparel';
            sgBtn.textContent = 'Size guide';
            optHead.appendChild(optLabel);
            optHead.appendChild(sgBtn);
            fs.appendChild(optHead);

            const pills = document.createElement('div');
            pills.className = 'rw__pills';
            const defaultVar = getDefaultVariant(item);
            const defaultOpt = defaultVar ? defaultVar.o[0] : null;
            const radioName = `rw-g-${gender}-l-${li}-i-${ii}`;

            item.sizes.forEach((sz) => {
              const pill = document.createElement('label');
              pill.className = 'rw__pill';
              const inp = document.createElement('input');
              inp.type = 'radio';
              inp.name = radioName;
              inp.value = sz;
              inp.setAttribute('data-rw-option', '');
              if (sz === defaultOpt) inp.checked = true;
              const pillSpan = document.createElement('span');
              pillSpan.className = 'rw__pill-label';
              pillSpan.textContent = sz;
              pill.appendChild(inp);
              pill.appendChild(pillSpan);
              pills.appendChild(pill);
            });

            fs.appendChild(pills);
            picker.appendChild(fs);

            const confirmBtn = document.createElement('button');
            confirmBtn.type = 'button';
            confirmBtn.className = 'rw__confirm';
            confirmBtn.setAttribute('data-rw-confirm', '');
            const confirmLbl = document.createElement('span');
            confirmLbl.setAttribute('data-rw-confirm-label', '');
            confirmLbl.dataset.add = 'Add to bag';
            confirmLbl.textContent = 'Add to bag';
            confirmBtn.appendChild(confirmLbl);
            picker.appendChild(confirmBtn);

            liEl.appendChild(picker);
            itemsList.appendChild(liEl);
          });

          panel.appendChild(itemsList);

          // Bundle summary
          const discountRate = getActiveBundleDiscountRate();
          const discountPct = formatDiscountPercent(discountRate);
          const pricing = computeLookBundlePricing(look.products, ALL_COLLECTION_ITEMS, discountRate);
          const bundle = document.createElement('div');
          bundle.className = 'rw__bundle has-rule';

          const msgP = document.createElement('p');
          msgP.className = 'rw__msg';
          msgP.setAttribute('data-rw-msg', '');
          msgP.setAttribute('aria-live', 'polite');
          bundle.appendChild(msgP);

          const bRow = document.createElement('div');
          bRow.className = 'rw__bundle-row';

          const bCopy = document.createElement('div');
          bCopy.className = 'rw__bundle-copy';
          const bTitle = document.createElement('span');
          bTitle.className = 'rw__bundle-title';
          bTitle.textContent = 'Full Look Edit';
          const bNote = document.createElement('span');
          bNote.className = 'rw__bundle-note';
          bNote.setAttribute('data-rw-bundle-note', '');
          bNote.textContent = `Save ${discountPct} on complete styling`;
          bCopy.appendChild(bTitle);
          bCopy.appendChild(bNote);

          const bPrice = document.createElement('div');
          bPrice.className = 'rw__bundle-price';
          const sEl = document.createElement('s');
          sEl.setAttribute('data-rw-bundle-subtotal', '');
          sEl.textContent = moneyFmt.format(pricing.subtotal);
          const strongEl = document.createElement('strong');
          strongEl.setAttribute('data-rw-bundle-total', '');
          strongEl.textContent = moneyFmt.format(pricing.bundleTotal);
          bPrice.appendChild(sEl);
          bPrice.appendChild(strongEl);

          bRow.appendChild(bCopy);
          bRow.appendChild(bPrice);
          bundle.appendChild(bRow);

          const bSizesRow = document.createElement('div');
          bSizesRow.className = 'rw__bundle-sizes-row';
          const bSizesText = document.createElement('span');
          bSizesText.className = 'rw__bundle-sizes';
          bSizesText.setAttribute('data-rw-bundle-sizes', '');
          const editSizesBtn = document.createElement('button');
          editSizesBtn.type = 'button';
          editSizesBtn.className = 'rw__edit-sizes-btn';
          editSizesBtn.setAttribute('data-rw-edit-sizes', '');
          editSizesBtn.textContent = 'Edit sizes';
          bSizesRow.appendChild(bSizesText);
          bSizesRow.appendChild(editSizesBtn);
          bundle.appendChild(bSizesRow);

          const ctaBtn = document.createElement('button');
          ctaBtn.type = 'button';
          ctaBtn.className = 'rw__cta';
          ctaBtn.setAttribute('data-rw-all', '');
          const ctaAdd = document.createElement('span');
          ctaAdd.className = 'rw__cta-add';
          ctaAdd.textContent = `Add all ${look.products.length} pieces to bag`;
          const ctaM = document.createElement('span');
          ctaM.className = 'rw__cta-m';
          ctaM.setAttribute('data-rw-cta-m', '');
          ctaM.textContent = `Add Look 0${li + 1} · ${moneyFmt.format(pricing.bundleTotal)}`;
          const ctaDone = document.createElement('span');
          ctaDone.className = 'rw__cta-done';
          ctaDone.textContent = 'Complete Look in Bag ✓';
          ctaBtn.appendChild(ctaAdd);
          ctaBtn.appendChild(ctaM);
          ctaBtn.appendChild(ctaDone);
          ctaBtn.appendChild(this._createAddSvg('rw__cta-arrow', '0 0 16 16', 'M3 8h10M9 4l4 4-4 4'));
          ctaBtn.appendChild(this._createAddSvg('rw__cta-spin', '0 0 16 16', 'M8 2a6 6 0 1 1-4.24 1.76'));

          bundle.appendChild(ctaBtn);

          const lookSlug = getLookSlug(look);
          const lookActions = document.createElement('div');
          lookActions.className = 'rw__look-actions';

          const saveLookBtn = document.createElement('button');
          saveLookBtn.type = 'button';
          saveLookBtn.className = 'rw__look-action-btn';
          saveLookBtn.dataset.rwSaveLook = lookSlug;
          const isLookSaved = SavedLooksStore.has(lookSlug);
          saveLookBtn.setAttribute('aria-pressed', isLookSaved ? 'true' : 'false');
          saveLookBtn.textContent = isLookSaved ? 'Look Saved ✓' : 'Save Look';
          saveLookBtn.addEventListener('click', () => {
            const added = SavedLooksStore.toggle(lookSlug);
            StylingBag.showToast(added ? `Saved ${look.name} to wishlist` : `Removed ${look.name} from saved looks`);
          });

          const shareLookBtn = document.createElement('button');
          shareLookBtn.type = 'button';
          shareLookBtn.className = 'rw__look-action-btn';
          shareLookBtn.textContent = 'Share Look';
          shareLookBtn.addEventListener('click', async () => {
            const lookNumStr = String(li + 1).padStart(2, '0');
            const shareUrl = `${window.location.origin}/?gender=${gender}&look=${lookNumStr}`;
            try {
              if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(shareUrl);
              }
            } catch {
              // ignore clipboard block
            }
            shareLookBtn.textContent = 'Link Copied ✓';
            StylingBag.showToast(`Share link copied for ${look.name}`);
            window.setTimeout(() => {
              shareLookBtn.textContent = 'Share Look';
            }, 1600);
          });

          lookActions.appendChild(saveLookBtn);
          lookActions.appendChild(shareLookBtn);
          bundle.appendChild(lookActions);

          panel.appendChild(bundle);
          this._panelsWrap.appendChild(panel);
        });
        this._panels = Array.from(this._panelsWrap.querySelectorAll('[data-rw-panel]'));
      }

      this.querySelectorAll('[data-model-image]').forEach((im) => this._initDecodeImg(im));
      this._detectFeet();
      this.querySelectorAll('.rw__item').forEach((card) => this._updatePicker(card, false));
    }

    _detectFeet() {
      this._heroes.forEach((hero) => {
        const probeUrl = hero.dataset.probe;
        const lookIdx = Number(hero.dataset.index);
        if (!probeUrl) return;
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            try {
              const cw = 48;
              const ch = Math.max(1, Math.round((cw * img.naturalHeight) / Math.max(1, img.naturalWidth)));
              const canvas = document.createElement('canvas');
              canvas.width = cw;
              canvas.height = ch;
              const ctx = canvas.getContext('2d');
              if (!ctx) return;
              ctx.drawImage(img, 0, 0, cw, ch);
              const data = ctx.getImageData(0, 0, cw, ch).data;
              let lastRow = ch - 1;
              outer: for (let y = ch - 1; y >= 0; y--) {
                for (let x = 0; x < cw; x++) {
                  if (data[(y * cw + x) * 4 + 3] > 40) {
                    lastRow = y;
                    break outer;
                  }
                }
              }
              const foot = clamp((ch - 1 - lastRow) / ch, 0, 0.4);
              const val = foot.toFixed(4);
              hero.style.setProperty('--rw-foot', val);
              this._bodies.forEach((b) => {
                if (b.lookIdx === lookIdx) {
                  b.el.style.setProperty('--rw-foot', val);
                }
              });
            } catch {
              // Tainted canvas keeps offset 0
            }
          };
          img.src = probeUrl;
        } catch {
          // ignore
        }
      });
    }

    _measure() {
      const vw = window.innerWidth;
      const vhNow = window.innerHeight;
      if (vw !== this._latchedW || Math.abs(vhNow - this._latchedVH) >= 160) {
        this._latchedW = vw;
        this._latchedVH = vhNow;
      }

      const wasPhone = this._isPhone;
      const metrics = computeStageMetrics({ vw, W: 1, H: 1 });
      this._isPhone = metrics.isPhone;
      this._isCompact = metrics.isCompact;

      if (wasPhone !== this._isPhone && !this._dragging) {
        this._cur = this._target;
        this._vel = 0;
      }

      if (wasPhone && !this._isPhone && this._activeSheetCard) {
        this._closeMobileSheet(false);
      }

      if (this._isPhone) {
        const pct = clamp(Number(this.dataset.mheightVh || 106), 50, 120);
        const frameH = Math.round((this._latchedVH * pct) / 100);
        this.style.setProperty('--rw-frame-h', `${frameH}px`);
      } else {
        let headerH = 0;
        const headerSelectors = '.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar';
        document.querySelectorAll(headerSelectors).forEach((el) => {
          if (!el.contains(this) && !el.hidden && el.offsetHeight > 0) {
            headerH += el.offsetHeight;
          }
        });
        const frameH = Math.max(380, vhNow - headerH);
        this.style.setProperty('--rw-frame-h', `${frameH}px`);
      }

      if (!this._stage) return;
      const rect = this._stage.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      this._W = W;
      this._H = H;

      const stageMetrics = computeStageMetrics({ vw, W, H });
      this._isPhone = stageMetrics.isPhone;
      this._isCompact = stageMetrics.isCompact;
      this._fs = stageMetrics.fs;
      this._hy = stageMetrics.hy;
      this._stageModelH = stageMetrics.modelH;
      this._stage.style.setProperty('--rw-model-h', `${stageMetrics.modelH}px`);
      this._stage.style.setProperty('--rw-fs', String(stageMetrics.fs));
      this._stage.style.setProperty('--rw-hx', `${stageMetrics.hx}px`);
      this._stage.style.setProperty('--rw-hy', `${stageMetrics.hy}px`);
      this.style.setProperty('--rw-ax', stageMetrics.axPct);
      this._unit = stageMetrics.unit;

      for (const b of this._bodies) {
        b.w = b.el.offsetWidth || Math.round(stageMetrics.modelW);
      }

      if (this._zoomed) {
        this._sizePopupModel();
      }

      this._renderAll();
    }

    _setStill(val) {
      if (this._still === val) return;
      this._still = val;
      this.classList.toggle('rw--still', val);
    }

    _kick() {
      if (!this._visible || document.hidden) return;
      if (!this._rafId) {
        this._lastTime = 0;
        this._rafId = requestAnimationFrame((ts) => this._frame(ts));
      }
    }

    _frame(ts) {
      this._rafId = 0;
      if (!this._visible || document.hidden) return;

      const dt = this._lastTime ? Math.min(0.034, (ts - this._lastTime) / 1000) : 1 / 60;
      this._lastTime = ts;

      let moving = this._dragging;

      if (this._reduceMotion) {
        this._cur = this._target;
        this._vel = 0;
      } else {
        const h = dt / 3;
        for (let s = 0; s < 3; s++) {
          const acc = -this._K * (this._cur - this._target) - this._C * this._vel;
          this._vel += acc * h;
          this._cur += this._vel * h;
        }
        if (!this._dragging && Math.abs(this._cur - this._target) <= 0.0005 && Math.abs(this._vel) <= 0.0005) {
          this._cur = this._target;
          this._vel = 0;
        } else {
          moving = true;
        }
      }

      if (moving) {
        this._setStill(false);
        this._renderAll();
        this._rafId = requestAnimationFrame((t) => this._frame(t));
      } else {
        this._setStill(true);
        this._renderAll();
      }
    }

    _put(b, x, bottom, scale, opacity, blur, z, brightness = 1) {
      if (!b) return;
      if (x + (b.w * scale) / 2 < -4 || x - (b.w * scale) / 2 > this._W + 4) {
        opacity = 0;
      }
      b.el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
      b.el.style.opacity = opacity.toFixed(3);
      b.el.style.zIndex = String(z);
      b.el.style.visibility = opacity < 0.01 ? 'hidden' : '';
      b.el.style.pointerEvents = opacity < 0.5 ? 'none' : '';
      const filters = [];
      if (blur > 0.05) filters.push(`blur(${blur.toFixed(1)}px)`);
      if (brightness < 0.99) filters.push(`brightness(${brightness.toFixed(2)})`);
      const filterStr = filters.join(' ');
      if (b.lastBlur !== filterStr) {
        b.el.style.filter = filterStr;
        b.lastBlur = filterStr;
      }
    }

    _renderAll() {
      const W = this._W;
      const H = this._H;
      if (!W || !H || this._bodies.length === 0) return;

      const step = (2 * Math.PI) / this._N;
      const activeHero = this._heroes?.[this._index];
      const activeHeroImg = activeHero?.querySelector('img[data-model-image]');
      const activeHeroReady = this._still && Boolean(activeHeroImg && activeHeroImg.classList.contains('is-decoded'));

      for (let a = 0; a < this._N; a++) {
        let phi = ((a - this._cur) * step) % (2 * Math.PI);
        if (phi > Math.PI) phi -= 2 * Math.PI;
        if (phi <= -Math.PI) phi += 2 * Math.PI;

        const t = computeBodyTransform({
          phi,
          step,
          W,
          H,
          modelH: this._stageModelH,
          hy: this._hy,
          fs: this._fs,
          isPhone: this._isPhone,
          isCompact: this._isCompact,
          isStill: activeHeroReady,
        });
        this._put(this._bodies[a], t.x, t.bottom, t.scale, t.opacity, t.blur, t.z, t.brightness);
      }
    }

    _getBodyRank(a) {
      let r = ((a - Math.round(this._target)) % this._N + this._N) % this._N;
      if (r > this._N / 2) r -= this._N;
      return r;
    }

    _setIndex(i, silent = false) {
      const idx = ((i % this._N_LOOKS) + this._N_LOOKS) % this._N_LOOKS;
      this._index = idx;

      [idx, (idx + 1) % this._N_LOOKS, (idx - 1 + this._N_LOOKS) % this._N_LOOKS].forEach((hi) => {
        const heroImg = this._heroes?.[hi]?.querySelector('img[data-model-image]');
        if (heroImg && heroImg.loading !== 'eager') {
          heroImg.loading = 'eager';
        }
      });

      const maxReach = this._isPhone ? 1 : 2;
      for (let a = 0; a < this._N; a++) {
        const b = this._bodies[a];
        if (!b) continue;
        const rank = this._getBodyRank(a);
        const reachable = rank !== 0 && Math.abs(rank) <= maxReach;
        if (reachable) {
          b.el.removeAttribute('aria-hidden');
          if (b.hit) b.hit.tabIndex = 0;
        } else {
          b.el.setAttribute('aria-hidden', 'true');
          if (b.hit) b.hit.tabIndex = -1;
        }
      }

      if (!silent) {
        if (this._zoomed) this._closeZoom();
        if (this._activeSheetCard) this._closeMobileSheet(false);

        this.style.setProperty('--rw-progress', ((idx + 1) / this._N_LOOKS).toFixed(3));

        this._heroes.forEach((hero, hi) => {
          const isOn = hi === idx;
          const wasOn = hero.classList.contains('is-on');
          hero.classList.toggle('is-on', isOn);
          hero.classList.toggle('was', !isOn && wasOn);
          if (isOn) {
            hero.removeAttribute('aria-hidden');
          } else {
            hero.setAttribute('aria-hidden', 'true');
          }
          const zoomBtn = hero.querySelector('[data-rw-zoom]');
          if (zoomBtn) zoomBtn.tabIndex = isOn ? 0 : -1;
        });

        if (!this._reduceMotion && this._stage) {
          this._stage.classList.remove('is-sweep');
          void this._stage.offsetWidth;
          this._stage.classList.add('is-sweep');
        }

        const activeHero = this._heroes[idx];
        if (this._liveEl && activeHero) {
          this._liveEl.textContent = activeHero.dataset.label || '';
        }

        this._ticks.forEach((tick, ti) => {
          tick.setAttribute('aria-current', ti === idx ? 'true' : 'false');
          tick.classList.toggle('is-past', ti < idx);
        });

        this._panels.forEach((p, pi) => {
          p.hidden = pi !== idx;
          p.classList.remove('is-in');
        });
        const activePanel = this._panels[idx];
        if (activePanel) {
          void activePanel.offsetWidth;
          activePanel.classList.add('is-in');
          const tpl = activePanel.querySelector('[data-rw-pieces-text]');
          if (this._piecesEl && tpl) {
            this._piecesEl.textContent = tpl.textContent;
            this._piecesEl.classList.remove('is-swap');
            void this._piecesEl.offsetWidth;
            this._piecesEl.classList.add('is-swap');
          }
        }

        this._clearHot();
        this._restartAutoplayCycle();
        this._emitStateChange();
      } else {
        this.style.setProperty('--rw-progress', ((idx + 1) / this._N_LOOKS).toFixed(3));
        this._heroes.forEach((hero, hi) => {
          const isOn = hi === idx;
          hero.classList.toggle('is-on', isOn);
          hero.classList.remove('was');
          if (isOn) hero.removeAttribute('aria-hidden');
          else hero.setAttribute('aria-hidden', 'true');
          const zoomBtn = hero.querySelector('[data-rw-zoom]');
          if (zoomBtn) zoomBtn.tabIndex = isOn ? 0 : -1;
        });
        this._ticks.forEach((tick, ti) => {
          tick.setAttribute('aria-current', ti === idx ? 'true' : 'false');
          tick.classList.toggle('is-past', ti < idx);
        });
        this._panels.forEach((p, pi) => {
          p.hidden = pi !== idx;
          p.classList.toggle('is-in', pi === idx);
        });
        const activePanel = this._panels[idx];
        if (activePanel) {
          const tpl = activePanel.querySelector('[data-rw-pieces-text]');
          if (this._piecesEl && tpl) this._piecesEl.textContent = tpl.textContent;
        }
      }

      this._kick();
    }

    _moveTo(T) {
      this._target = T;
      this._setStill(false);
      this._setIndex(T, false);
    }

    _next() {
      this._moveTo(Math.round(this._target) + 1);
    }

    _prev() {
      this._moveTo(Math.round(this._target) - 1);
    }

    _go(i) {
      let d = (((i - this._index) % this._N_LOOKS) + this._N_LOOKS) % this._N_LOOKS;
      if (d > 3) d -= this._N_LOOKS;
      this._moveTo(Math.round(this._target) + d);
    }

    _play(on) {
      this._playing = on;
      this.classList.toggle('is-playing', on);
      if (this._autoBtn) {
        this._autoBtn.classList.toggle('is-playing', on);
        this._autoBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (this._autoTimer) {
        clearTimeout(this._autoTimer);
        this._autoTimer = 0;
      }
      if (on) {
        this._restartAutoplayCycle();
      } else {
        this._ticks.forEach((t) => t.classList.remove('is-run'));
      }
    }

    _restartAutoplayCycle() {
      if (this._autoTimer) {
        clearTimeout(this._autoTimer);
        this._autoTimer = 0;
      }
      this._ticks.forEach((t) => t.classList.remove('is-run'));
      if (!this._playing) return;

      const curTick = this._ticks[this._index];
      if (curTick) {
        void curTick.offsetWidth;
        curTick.classList.add('is-run');
      }

      const speed = Number(this.dataset.speed || 5000);
      this._autoTimer = setTimeout(() => {
        if (
          this._playing &&
          this._visible &&
          !this._dragging &&
          !document.hidden &&
          !this._panelHover &&
          !this._zoomed &&
          !this._engaged
        ) {
          this._next();
        } else if (this._playing) {
          this._restartAutoplayCycle();
        }
      }, speed);
    }

    _engage() {
      if (this._engaged) return;
      this._engaged = true;
      this._play(false);
    }

    _clearHot() {
      this.querySelectorAll('.is-hot').forEach((el) => {
        el.classList.remove('is-hot');
        if (el.classList.contains('rw__pin')) el.setAttribute('aria-pressed', 'false');
      });
    }

    _hot(n, scroll = false, { openInspect = false } = {}) {
      this._clearHot();
      const pinContainer = this._zoomed ? this._lbStage : this._heroes[this._index];
      if (pinContainer) {
        const pin = pinContainer.querySelector(`[data-rw-pin="${n}"]`);
        if (pin) {
          pin.classList.add('is-hot');
          pin.setAttribute('aria-pressed', 'true');
        }
      }
      const activePanel = this._panels[this._index];
      if (activePanel) {
        const card = activePanel.querySelector(`[data-rw-card="${n}"]`);
        if (card) {
          card.classList.add('is-hot');
          if (scroll) {
            this._revealCard(card);
          }
          if (openInspect && !card.classList.contains('is-added')) {
            const picker = card.querySelector('[data-rw-picker]');
            if (this._isPhone || (picker && picker.hidden)) {
              this._openPicker(card, card.querySelector('[data-rw-add]'));
            }
          }
        }
      }
    }

    _revealCard(card) {
      const list = card.closest('.rw__items');
      const behavior = this._reduceMotion ? 'auto' : 'smooth';
      if (list && list.scrollWidth > list.clientWidth + 2) {
        const left = card.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft - 20;
        list.scrollTo({ left: Math.max(0, left), behavior });
      } else if (list && list.scrollHeight > list.clientHeight + 2) {
        const top = card.offsetTop - list.offsetTop - 12;
        list.scrollTo({ top: Math.max(0, top), behavior });
      } else {
        const rect = card.getBoundingClientRect();
        if (rect.top < 0 || rect.bottom > window.innerHeight - 140) {
          window.scrollBy({ top: rect.top - 0.3 * window.innerHeight, behavior });
        }
      }
    }

    _openZoom() {
      if (this._zoomed || !this._lbEl || !this._lbStage) return;
      const hero = this._heroes[this._index];
      if (!hero) return;

      this._engage();
      this._clearHot();

      if (this._lbTimer) {
        clearTimeout(this._lbTimer);
        this._lbTimer = 0;
      }

      this._lbStage.textContent = '';

      const wrapper = document.createElement('div');
      wrapper.className = 'rw__lb-model';

      const heroShadow = hero.querySelector('.rw__shadow');
      const heroFigure = hero.querySelector('.rw__figure');
      if (heroShadow) wrapper.appendChild(heroShadow.cloneNode(true));

      const clonedFigure = heroFigure ? heroFigure.cloneNode(true) : null;
      if (clonedFigure) {
        const zoomBtn = clonedFigure.querySelector('[data-rw-zoom]');
        if (zoomBtn) zoomBtn.remove();
        clonedFigure.querySelectorAll('[data-rw-pin]').forEach((pin) => {
          pin.tabIndex = 0;
        });
        clonedFigure.querySelectorAll('img').forEach((img) => {
          img.setAttribute('loading', 'eager');
          img.classList.add('is-decoded');
        });
        const foot = hero.style.getPropertyValue('--rw-foot');
        if (foot) wrapper.style.setProperty('--rw-foot', foot);
        wrapper.appendChild(clonedFigure);
      }

      this._lbStage.appendChild(wrapper);

      const word = this._lbEl.dataset.word || 'Look';
      if (this._lbKicker) {
        this._lbKicker.textContent = `${word} 0${this._index + 1} · ${this._gender === 'women' ? 'Women' : 'Men'}`;
      }
      if (this._lbName) {
        this._lbName.textContent = hero.dataset.name || '';
      }

      this._sizePopupModel();

      if (!this._reduceMotion && heroFigure && clonedFigure) {
        const a = heroFigure.getBoundingClientRect();
        const b = clonedFigure.getBoundingClientRect();
        if (a.height > 0 && b.height > 0) {
          wrapper.style.transformOrigin = '0 100%';
          wrapper.style.transition = 'none';
          wrapper.style.transform = `translate3d(${(a.left - b.left).toFixed(2)}px, ${(a.bottom - b.bottom).toFixed(2)}px, 0) scale(${(a.height / b.height).toFixed(4)})`;
          void wrapper.offsetWidth;
          wrapper.style.transition = '';
          wrapper.style.transform = '';
        }
      }

      this._zoomed = true;
      this.classList.add('rw--zoom');
      this._lbEl.setAttribute('aria-hidden', 'false');

      const closeBtn = this._lbEl.querySelector('[data-rw-zoom-close]');
      if (closeBtn) {
        requestAnimationFrame(() => closeBtn.focus({ preventScroll: true }));
      }
    }

    _sizePopupModel() {
      if (!this._lbStage) return;
      const wrapper = this._lbStage.querySelector('.rw__lb-model');
      if (!wrapper) return;
      const rect = this._lbStage.getBoundingClientRect();
      const h = Math.max(160, Math.min(rect.height, rect.width / 0.5625));
      wrapper.style.setProperty('--rw-model-h', `${Math.round(h)}px`);
      const sizesVal = `${Math.round(h * 0.5625)}px`;
      wrapper.querySelectorAll('img').forEach((img) => {
        img.setAttribute('sizes', sizesVal);
      });
    }

    _closeZoom() {
      if (!this._zoomed || !this._lbEl || !this._lbStage) return;
      this._zoomed = false;

      const wrapper = this._lbStage.querySelector('.rw__lb-model');
      const hero = this._heroes[this._index];
      const heroFigure = hero ? hero.querySelector('.rw__figure') : null;
      const clonedFigure = wrapper ? wrapper.querySelector('.rw__figure') : null;

      if (!this._reduceMotion && wrapper && heroFigure && clonedFigure) {
        const a = heroFigure.getBoundingClientRect();
        const b = clonedFigure.getBoundingClientRect();
        if (a.height > 0 && b.height > 0) {
          wrapper.style.transformOrigin = '0 100%';
          wrapper.style.transform = `translate3d(${(a.left - b.left).toFixed(2)}px, ${(a.bottom - b.bottom).toFixed(2)}px, 0) scale(${(a.height / b.height).toFixed(4)})`;
        }
      }

      const hadFocus = this._lbEl.contains(document.activeElement);
      this.classList.remove('rw--zoom');
      this._lbEl.setAttribute('aria-hidden', 'true');
      this._clearHot();

      if (hadFocus && this._stage) {
        this._stage.focus({ preventScroll: true });
      }

      if (this._lbTimer) clearTimeout(this._lbTimer);
      this._lbTimer = setTimeout(() => {
        if (!this._zoomed && this._lbStage) {
          this._lbStage.textContent = '';
        }
        this._lbTimer = 0;
      }, 950);
    }

    _updatePicker(card, markTouched = false) {
      const picker =
        card.querySelector('[data-rw-picker]') ||
        (this._activeSheetCard === card && this._sheetHost ? this._sheetHost.querySelector('[data-rw-picker]') : null);
      if (!picker) return;
      const prodId = card.dataset.prodId || picker.dataset.prodId;
      const catalogItem = prodId ? ITEM_BY_ID.get(prodId) : null;
      if (!catalogItem || !Array.isArray(catalogItem.variants)) return;
      const variants = catalogItem.variants;

      const fieldsets = Array.from(picker.querySelectorAll('.rw__opt'));
      const selectedValues = fieldsets.map((fs) => {
        const checked = fs.querySelector('input[type="radio"]:checked');
        return checked ? checked.value : null;
      });

      const match = variants.find((v) =>
        selectedValues.every((val, idx) => val === null || v.o[idx] === val)
      );

      fieldsets.forEach((fs, idx) => {
        fs.querySelectorAll('.rw__pill').forEach((pill) => {
          const input = pill.querySelector('input');
          if (!input) return;
          const avail = variants.some(
            (v) =>
              v.a &&
              v.o[idx] === input.value &&
              selectedValues.every((val, j) => j === idx || val === null || v.o[j] === val)
          );
          pill.classList.toggle('is-unavailable', !avail);
        });
      });

      const confirmBtn = picker.querySelector('[data-rw-confirm]');
      const confirmLabel = picker.querySelector('[data-rw-confirm-label]');

      const inlineBtn = card.querySelector('.rw__size-inline');
      if (match && match.a) {
        card.dataset.selected = String(match.id);
        card.dataset.selectedLabel = match.o.join(' / ');
        delete card.dataset.soldout;
        if (confirmBtn) confirmBtn.disabled = false;
        if (confirmLabel) confirmLabel.textContent = confirmLabel.dataset.add || 'Add to bag';
        if (inlineBtn) inlineBtn.textContent = `Size: ${match.o.join(' / ')} · Edit`;
      } else {
        delete card.dataset.selected;
        delete card.dataset.selectedLabel;
        card.dataset.soldout = '1';
        if (confirmBtn) confirmBtn.disabled = true;
        if (confirmLabel) confirmLabel.textContent = this.dataset.msgSoldout || 'Sold out';
        if (inlineBtn) inlineBtn.textContent = 'Sold out';
      }

      if (markTouched) {
        card.dataset.touched = '1';
      }

      this._updateBundleSizeSummary(card.closest('.rw__look-panel'));
    }

    _updateBundleSizeSummary(panel) {
      if (!panel) return;
      const summaryEl = panel.querySelector('[data-rw-bundle-sizes]');
      if (!summaryEl) return;
      const parts = [];
      panel.querySelectorAll('.rw__item').forEach((card, idx) => {
        const lbl = card.dataset.selectedLabel || '—';
        parts.push(`${idx + 1}: ${lbl}`);
      });
      summaryEl.textContent = parts.join(' · ');
    }

    _openPicker(card, triggerBtn) {
      const picker = card.querySelector('[data-rw-picker]');
      if (!picker) return;

      if (this._isPhone) {
        if (this._activeSheetCard === card) {
          this._closeMobileSheet(true);
          return;
        }
        if (this._activeSheetCard) {
          this._closeMobileSheet(false);
        }

        const host = document.createElement('div');
        host.className = 'rw-sheet-host';

        const cs = getComputedStyle(this);
        const vars = [
          '--rw-panel', '--rw-text', '--rw-muted', '--rw-line', '--rw-accent',
          '--rw-on-accent', '--rw-btn-bg', '--rw-btn-fg', '--rw-btn-radius',
          '--rw-pill-radius', '--rw-bar-r', '--rw-thumb-radius', '--rw-pt-size',
          '--rw-price', '--rw-opt', '--rw-ease', '--rw-ease-sheet', '--rw-ease-spring',
        ];
        for (const v of vars) {
          host.style.setProperty(v, cs.getPropertyValue(v));
        }
        host.style.fontFamily = cs.fontFamily;
        host.style.color = cs.color;

        const scrim = document.createElement('button');
        scrim.type = 'button';
        scrim.className = 'rw__pick-scrim';
        scrim.setAttribute('data-rw-pick-close', '');
        scrim.tabIndex = -1;
        scrim.setAttribute('aria-hidden', 'true');
        host.appendChild(scrim);

        picker.hidden = false;
        host.appendChild(picker);
        document.body.appendChild(host);

        host.addEventListener('click', (e) => this._handleClick(e));
        host.addEventListener('change', (e) => {
          const input = e.target.closest('input[data-rw-option]');
          if (input) {
            this._engage();
            this._updatePicker(card, true);
          }
        });
        host.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            this._closeMobileSheet(true);
          }
        });

        requestAnimationFrame(() => host.classList.add('is-open'));

        this._sheetHost = host;
        this._activeSheetCard = card;
        this._sheetTrigger = triggerBtn || card.querySelector('[data-rw-add]');
        this.classList.add('rw--picking');
        card.classList.add('is-picking');
        if (this._sheetTrigger) this._sheetTrigger.setAttribute('aria-expanded', 'true');

        const checked = picker.querySelector('input[type="radio"]:checked') || picker.querySelector('input[type="radio"]');
        if (checked) checked.focus({ preventScroll: true });
      } else {
        const isOpen = !picker.hidden;
        if (isOpen) {
          this._closeInlinePicker(card);
        } else {
          picker.hidden = false;
          card.classList.add('is-picking');
          const addBtn = card.querySelector('[data-rw-add]');
          if (addBtn) addBtn.setAttribute('aria-expanded', 'true');
          this._revealCard(card);
          const checked = picker.querySelector('input[type="radio"]:checked') || picker.querySelector('input[type="radio"]');
          if (checked) checked.focus({ preventScroll: true });
        }
      }
    }

    _closeInlinePicker(card) {
      const picker = card.querySelector('[data-rw-picker]');
      if (picker) picker.hidden = true;
      card.classList.remove('is-picking');
      const addBtn = card.querySelector('[data-rw-add]');
      if (addBtn) addBtn.setAttribute('aria-expanded', 'false');
    }

    _closeMobileSheet(restoreFocus = false) {
      if (!this._sheetHost || !this._activeSheetCard) return;
      const host = this._sheetHost;
      const card = this._activeSheetCard;
      const trigger = this._sheetTrigger;

      const picker = host.querySelector('[data-rw-picker]');
      if (picker) {
        picker.hidden = true;
        card.appendChild(picker);
      }

      card.classList.remove('is-picking');
      if (trigger && !card.classList.contains('is-added')) {
        trigger.setAttribute('aria-expanded', 'false');
      }

      host.remove();
      this._sheetHost = null;
      this._activeSheetCard = null;
      this._sheetTrigger = null;
      this.classList.remove('rw--picking');

      if (restoreFocus && trigger) {
        trigger.focus({ preventScroll: true });
      }
    }

    _markAdded(card) {
      if (this._activeSheetCard === card) {
        this._closeMobileSheet(false);
      } else {
        this._closeInlinePicker(card);
      }
      card.classList.remove('is-loading');
      card.classList.add('is-added');
      const addBtn = card.querySelector('[data-rw-add]');
      if (addBtn) {
        addBtn.removeAttribute('aria-expanded');
        if (addBtn.dataset.addedLabel) {
          addBtn.setAttribute('aria-label', addBtn.dataset.addedLabel);
        }
      }
      if (!this._reduceMotion && navigator.vibrate) {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore
        }
      }
    }

    _checkComplete(panel) {
      if (!panel) return;
      const cards = Array.from(panel.querySelectorAll('.rw__item'));
      if (cards.length < 2) return;
      const allAdded = cards.every((c) => c.classList.contains('is-added'));
      if (allAdded) {
        panel.classList.add('is-complete');
        const msg = panel.querySelector('[data-rw-msg]');
        if (msg) msg.textContent = '';
      }
    }

    _confirmCard(card) {
      if (card.classList.contains('is-added') || card.classList.contains('is-loading')) return;
      this._updatePicker(card, true);
      const variantId = Number(card.dataset.selected);
      const panel = card.closest('.rw__look-panel');
      const msg = panel ? panel.querySelector('[data-rw-msg]') : null;
      if (msg) msg.textContent = '';

      if (!Number.isSafeInteger(variantId)) {
        if (msg) msg.textContent = this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
        return;
      }

      card.classList.add('is-loading');
      try {
        StylingBag.add([{ id: variantId, quantity: 1, color: card.dataset.defaultColor || '' }]);
        this._markAdded(card);
        this._checkComplete(panel);
      } catch (err) {
        card.classList.remove('is-loading');
        if (msg) msg.textContent = (err && err.message) || this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
      }
    }

    _addAllLook(panel) {
      if (!panel || panel.classList.contains('is-complete')) return;
      const cta = panel.querySelector('[data-rw-all]');
      if (!cta || cta.classList.contains('is-loading')) return;

      const msg = panel.querySelector('[data-rw-msg]');
      if (msg) msg.textContent = '';

      const cards = Array.from(panel.querySelectorAll('.rw__item')).filter(
        (c) => !c.classList.contains('is-added') && !c.dataset.soldout
      );

      const ready = [];
      const pending = [];

      for (const card of cards) {
        const directId = Number(card.dataset.variantId);
        const selectedId = Number(card.dataset.selected);
        if (Number.isSafeInteger(directId)) {
          ready.push({ card, id: directId, color: card.dataset.defaultColor || '' });
        } else if (Number.isSafeInteger(selectedId) && selectedId > 0) {
          ready.push({ card, id: selectedId, color: card.dataset.defaultColor || '' });
        } else {
          pending.push(card);
        }
      }

      if (ready.length > 0) {
        cta.classList.add('is-loading');
        ready.forEach(({ card }) => card.classList.add('is-loading'));
        try {
          StylingBag.add(ready.map(({ id, color }) => ({ id, quantity: 1, color })));
          ready.forEach(({ card }) => this._markAdded(card));
        } catch (err) {
          ready.forEach(({ card }) => card.classList.remove('is-loading'));
          if (msg) msg.textContent = (err && err.message) || this.dataset.msgError || 'Couldn’t add to bag. Please try again.';
        } finally {
          cta.classList.remove('is-loading');
        }
      }

      if (pending.length > 0) {
        if (this._isPhone) {
          if (!this._activeSheetCard || this._activeSheetCard !== pending[0]) {
            this._openPicker(pending[0], pending[0].querySelector('[data-rw-add]'));
          }
        } else {
          pending.forEach((card) => {
            const picker = card.querySelector('[data-rw-picker]');
            if (picker && picker.hidden) {
              picker.hidden = false;
              card.classList.add('is-picking');
              const addBtn = card.querySelector('[data-rw-add]');
              if (addBtn) addBtn.setAttribute('aria-expanded', 'true');
            }
          });
          this._revealCard(pending[0]);
        }
        if (msg) {
          const tpl = this.dataset.msgChoose || 'Pick a size for: [items]';
          const names = pending.map((c) => c.dataset.title || '').filter(Boolean).join(', ');
          msg.textContent = tpl.replace('[items]', names);
        }
      }

      this._checkComplete(panel);
    }

    _handleClick(e) {
      if (performance.now() < this._suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const target = e.target;
      if (!(target instanceof Element)) return;

      // Gender toggle
      const genderBtn = target.closest('[data-rw-gender]');
      if (genderBtn) {
        this._engage();
        this._setGender(genderBtn.dataset.rwGender, true);
        return;
      }

      // Lighting grade preset
      const gradeBtn = target.closest('[data-rw-grade]');
      if (gradeBtn) {
        this._engage();
        this._setGrade(gradeBtn.dataset.rwGrade, true);
        return;
      }

      const pickClose = target.closest('[data-rw-pick-close]');
      if (pickClose) {
        if (this._activeSheetCard) {
          this._closeMobileSheet(true);
        } else {
          const card = pickClose.closest('.rw__item');
          if (card) this._closeInlinePicker(card);
        }
        return;
      }

      if (target.closest('[data-rw-zoom-close]')) {
        this._closeZoom();
        return;
      }

      if (this._zoomed && this._lbEl && (target === this._lbEl || target === this._lbStage)) {
        this._closeZoom();
        return;
      }

      if (target.closest('[data-rw-zoom]')) {
        this._openZoom();
        return;
      }

      if (target.closest('[data-rw-next]')) {
        this._next();
        return;
      }

      if (target.closest('[data-rw-prev]')) {
        this._prev();
        return;
      }

      const tick = target.closest('[data-rw-tick]');
      if (tick) {
        this._go(Number(tick.dataset.rwTick));
        return;
      }

      if (target.closest('[data-rw-auto]')) {
        if (!this._playing) {
          this._engaged = false;
          this._play(true);
        } else {
          this._play(false);
        }
        return;
      }

      const pin = target.closest('[data-rw-pin]');
      if (pin) {
        this._engage();
        this._dismissPinHint();
        this._hot(Number(pin.dataset.rwPin), true, { openInspect: true });
        return;
      }

      const goBtn = target.closest('[data-rw-go]');
      if (goBtn) {
        const bodyEl = goBtn.closest('[data-rw-model]');
        const a = this._bodies.findIndex((b) => b.el === bodyEl);
        if (a !== -1) {
          const rank = this._getBodyRank(a);
          if (rank !== 0 && Math.abs(rank) < 6) {
            this._moveTo(Math.round(this._target) + rank);
          } else if (rank === 0) {
            this._openZoom();
          }
        }
        return;
      }

      const sizeGuideBtn = target.closest('[data-rw-size-guide]');
      if (sizeGuideBtn) {
        this._engage();
        SizeGuideModal.open(sizeGuideBtn.dataset.rwSizeGuide, sizeGuideBtn);
        return;
      }

      const confirmBtn = target.closest('[data-rw-confirm]');
      if (confirmBtn) {
        const card = this._activeSheetCard || confirmBtn.closest('.rw__item');
        if (card) this._confirmCard(card);
        return;
      }

      const editSizesBtn = target.closest('[data-rw-edit-sizes]');
      if (editSizesBtn) {
        this._engage();
        const panel = editSizesBtn.closest('.rw__look-panel');
        if (!panel) return;
        const cards = Array.from(panel.querySelectorAll('.rw__item')).filter((c) => !c.classList.contains('is-added'));
        if (cards.length === 0) return;
        if (this._isPhone) {
          this._openPicker(cards[0], cards[0].querySelector('[data-rw-add]'));
        } else {
          const anyHidden = cards.some((c) => {
            const p = c.querySelector('[data-rw-picker]');
            return p && p.hidden;
          });
          cards.forEach((c) => {
            if (anyHidden) {
              const p = c.querySelector('[data-rw-picker]');
              if (p && p.hidden) this._openPicker(c, c.querySelector('[data-rw-add]'));
            } else {
              this._closeInlinePicker(c);
            }
          });
          editSizesBtn.textContent = anyHidden ? 'Done editing' : 'Edit sizes';
        }
        return;
      }

      const addBtn = target.closest('[data-rw-add]');
      if (addBtn) {
        const card = addBtn.closest('.rw__item');
        if (card && !card.classList.contains('is-added')) {
          this._openPicker(card, addBtn);
        }
        return;
      }

      const allBtn = target.closest('[data-rw-all]');
      if (allBtn) {
        const panel = allBtn.closest('.rw__look-panel');
        if (panel) this._addAllLook(panel);
      }
    }

    _updateCursorState(target) {
      if (!this._cursorEl) return;
      if (!this._dragging && target instanceof Element) {
        const isLink = Boolean(target.closest('[data-rw-pin], .rw__hit'));
        const isView = !isLink && Boolean(target.closest('.rw__hero.is-on [data-rw-zoom]'));
        this._cursorEl.classList.toggle('is-link', isLink);
        this._cursorEl.classList.toggle('is-view', isView);
      } else {
        this._cursorEl.classList.remove('is-link', 'is-view');
      }
    }

    _stepCursor() {
      this._cRaf = 0;
      if (!this._cursorEl) return;
      const factor = this._reduceMotion ? 1 : 0.18;
      this._cx += (this._ctx - this._cx) * factor;
      this._cy += (this._cty - this._cy) * factor;
      this._cursorEl.style.transform = `translate3d(${this._cx.toFixed(1)}px, ${this._cy.toFixed(1)}px, 0)`;
      if (Math.hypot(this._ctx - this._cx, this._cty - this._cy) >= 0.2) {
        this._cRaf = requestAnimationFrame(() => this._stepCursor());
      }
    }

    _setupListeners() {
      const onClickCapture = (e) => {
        if (performance.now() < this._suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      };
      this.addEventListener('click', onClickCapture, true);
      this._cleanups.push(() => this.removeEventListener('click', onClickCapture, true));

      const onClick = (e) => this._handleClick(e);
      this.addEventListener('click', onClick);
      this._cleanups.push(() => this.removeEventListener('click', onClick));

      if (this._genderBtns && this._genderBtns.length > 0) {
        const onExtGenderClick = (e) => {
          const btn = e.currentTarget;
          if (!(btn instanceof Element) || this.contains(btn)) return;
          this._engage();
          this._setGender(btn.dataset.rwGender, true);
        };
        const onExtGenderKeyDown = (e) => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          const btn = e.currentTarget;
          if (!(btn instanceof Element) || this.contains(btn)) return;
          e.preventDefault();
          const idx = this._genderBtns.indexOf(btn);
          const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + this._genderBtns.length) % this._genderBtns.length;
          const nextBtn = this._genderBtns[nextIdx];
          if (nextBtn) {
            nextBtn.focus();
            this._engage();
            this._setGender(nextBtn.dataset.rwGender, true);
          }
        };
        this._genderBtns.forEach((btn) => {
          if (!this.contains(btn)) {
            btn.addEventListener('click', onExtGenderClick);
            btn.addEventListener('keydown', onExtGenderKeyDown);
            this._cleanups.push(() => {
              btn.removeEventListener('click', onExtGenderClick);
              btn.removeEventListener('keydown', onExtGenderKeyDown);
            });
          }
        });
      }

      if (this._panelEl) {
        const onPanelClick = (e) => {
          if (e.target instanceof Element && e.target.closest('button, a, input, select, label')) {
            this._engage();
          }
        };
        const onPanelChange = (e) => {
          this._engage();
          if (e.target instanceof Element) {
            const opt = e.target.closest('input[data-rw-option]');
            if (opt) {
              const card = opt.closest('.rw__item');
              if (card) this._updatePicker(card, true);
            }
          }
        };
        const onPanelEnter = (e) => {
          if (e.pointerType === 'mouse') {
            this._panelHover = true;
          }
        };
        const onPanelLeave = (e) => {
          if (e.pointerType === 'mouse') {
            this._panelHover = false;
            if (this._playing) this._restartAutoplayCycle();
          }
        };
        const onPanelOver = (e) => {
          if (e.pointerType !== 'mouse') return;
          const card = e.target instanceof Element ? e.target.closest('.rw__item') : null;
          if (card) {
            this._hot(Number(card.dataset.rwCard), false);
          }
        };
        const onPanelOut = (e) => {
          if (e.pointerType !== 'mouse') return;
          const card = e.target instanceof Element ? e.target.closest('.rw__item') : null;
          if (card && (!e.relatedTarget || !(e.relatedTarget instanceof Element) || !card.contains(e.relatedTarget))) {
            this._clearHot();
          }
        };

        this._panelEl.addEventListener('click', onPanelClick);
        this._panelEl.addEventListener('change', onPanelChange);
        this._panelEl.addEventListener('pointerenter', onPanelEnter);
        this._panelEl.addEventListener('pointerleave', onPanelLeave);
        this._panelEl.addEventListener('pointerover', onPanelOver);
        this._panelEl.addEventListener('pointerout', onPanelOut);

        this._cleanups.push(() => {
          this._panelEl.removeEventListener('click', onPanelClick);
          this._panelEl.removeEventListener('change', onPanelChange);
          this._panelEl.removeEventListener('pointerenter', onPanelEnter);
          this._panelEl.removeEventListener('pointerleave', onPanelLeave);
          this._panelEl.removeEventListener('pointerover', onPanelOver);
          this._panelEl.removeEventListener('pointerout', onPanelOut);
        });
      }

      if (this._stage) {
        let dragState = null;

        const finishDrag = (e) => {
          if (!dragState) return;
          const ds = dragState;
          dragState = null;

          if (ds.active) {
            this._dragging = false;
            this.classList.remove('is-dragging');
            try {
              if (this._stage.hasPointerCapture(ds.id)) {
                this._stage.releasePointerCapture(ds.id);
              }
            } catch {
              // ignore
            }

            const samples = ds.samples;
            const first = samples[0];
            const last = samples[samples.length - 1];
            const dt = last && first ? last.time - first.time : 0;
            const vx = dt > 0 ? (last.x - first.x) / dt : 0;
            const dx = e.clientX - ds.startX;
            const from = Math.round(ds.t);
            const sign = -1;

            if (this._isPhone) {
              if (Math.abs(dx) > 30 || Math.abs(vx) > 0.3) {
                this._moveTo(from + sign * (dx > 0 ? 1 : -1));
              } else {
                this._moveTo(from);
              }
            } else {
              let i = Math.round(this._target + (sign * vx * 160) / this._unit);
              if (i === from && Math.abs(vx) > 0.3) {
                i = from + sign * (vx > 0 ? 1 : -1);
              }
              i = clamp(i, from - 2, from + 2);
              this._moveTo(i);
            }

            this._suppressClickUntil = performance.now() + 60;
            this._updateCursorState(e.target);
          }
        };

        const onPointerDown = (e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          dragState = {
            id: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            t: this._target,
            active: false,
            samples: [{ x: e.clientX, time: performance.now() }],
          };
        };

        const onPointerMove = (e) => {
          if (this._cursorEl && e.pointerType === 'mouse') {
            const rect = this._stage.getBoundingClientRect();
            this._ctx = e.clientX - rect.left;
            this._cty = e.clientY - rect.top;
            if (!this._cOn) {
              this._cOn = true;
              this._cx = this._ctx;
              this._cy = this._cty;
              this._cursorEl.style.transform = `translate3d(${this._cx.toFixed(1)}px, ${this._cy.toFixed(1)}px, 0)`;
              this._cursorEl.classList.add('is-on');
            } else if (!this._cRaf) {
              this._cRaf = requestAnimationFrame(() => this._stepCursor());
            }
            this._updateCursorState(e.target);
          }

          if (!dragState || e.pointerId !== dragState.id) return;
          if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
            finishDrag(e);
            return;
          }

          const dx = e.clientX - dragState.startX;
          const dy = e.clientY - dragState.startY;

          if (!dragState.active) {
            if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
              dragState = null;
              return;
            }
            if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
              dragState.active = true;
              this._dragging = true;
              this.classList.add('is-dragging');
              try {
                this._stage.setPointerCapture(dragState.id);
              } catch {
                // ignore
              }
              this._updateCursorState(e.target);
            } else {
              return;
            }
          }

          dragState.samples.push({ x: e.clientX, time: performance.now() });
          if (dragState.samples.length > 6) {
            dragState.samples.shift();
          }

          this._target = dragState.t - dx / this._unit;
          this._setStill(false);
          this._kick();
        };

        const onPointerUp = (e) => {
          if (dragState && e.pointerId === dragState.id) {
            finishDrag(e);
          }
        };

        const onPointerLeave = () => {
          if (this._cursorEl) {
            this._cOn = false;
            this._cursorEl.classList.remove('is-on', 'is-link', 'is-view');
          }
        };

        const onWheel = (e) => {
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
            e.preventDefault();
            const now = performance.now();
            if (now < this._wheelLockUntil) return;
            this._wheelAcc += e.deltaX;
            if (Math.abs(this._wheelAcc) > 45) {
              if (this._wheelAcc > 0) {
                this._next();
              } else {
                this._prev();
              }
              this._wheelAcc = 0;
              this._wheelLockUntil = now + 520;
            }
          }
        };

        const onStageKeyDown = (e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            this._next();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            this._prev();
          }
        };

        this._stage.addEventListener('pointerdown', onPointerDown);
        this._stage.addEventListener('pointermove', onPointerMove);
        this._stage.addEventListener('pointerup', onPointerUp);
        this._stage.addEventListener('pointercancel', onPointerUp);
        this._stage.addEventListener('pointerleave', onPointerLeave);
        this._stage.addEventListener('wheel', onWheel, { passive: false });
        this._stage.addEventListener('keydown', onStageKeyDown);

        this._cleanups.push(() => {
          this._stage.removeEventListener('pointerdown', onPointerDown);
          this._stage.removeEventListener('pointermove', onPointerMove);
          this._stage.removeEventListener('pointerup', onPointerUp);
          this._stage.removeEventListener('pointercancel', onPointerUp);
          this._stage.removeEventListener('pointerleave', onPointerLeave);
          this._stage.removeEventListener('wheel', onWheel);
          this._stage.removeEventListener('keydown', onStageKeyDown);
        });
      }

      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          if (this._activeSheetCard) {
            e.preventDefault();
            this._closeMobileSheet(true);
          } else if (this._zoomed) {
            e.preventDefault();
            this._closeZoom();
          }
        }
      };
      this.addEventListener('keydown', onKeyDown);
      this._cleanups.push(() => this.removeEventListener('keydown', onKeyDown));

      const onResize = () => {
        if (this._resizeTimer) clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this._resizeTimer = 0;
          this._measure();
        }, 120);
      };
      window.addEventListener('resize', onResize);
      this._cleanups.push(() => window.removeEventListener('resize', onResize));

      const onVisChange = () => {
        if (!document.hidden && this._visible) {
          this._kick();
          if (this._playing) this._restartAutoplayCycle();
        }
      };
      document.addEventListener('visibilitychange', onVisChange);
      this._cleanups.push(() => document.removeEventListener('visibilitychange', onVisChange));
    }
  }

  if (!customElements.get('runway-section')) {
    customElements.define('runway-section', RunwaySection);
  }

  const LookbookShowcase = (() => {
    const gridEl = document.querySelector('[data-lb-grid]');
    let openPopover = null;
    let openTrigger = null;

    function closePopover() {
      if (openPopover) {
        openPopover.hidden = true;
        openPopover = null;
      }
      if (openTrigger) {
        openTrigger.setAttribute('aria-expanded', 'false');
        openTrigger = null;
      }
    }

    function render() {
      if (!gridEl) return;
      gridEl.textContent = '';

      for (const edit of LOOKBOOK_EDITS) {
        const card = document.createElement('article');
        card.className = 'lb-card';

        const frame = document.createElement('div');
        frame.className = 'lb-frame';

        const img = document.createElement('img');
        img.src = edit.image;
        img.alt = edit.alt;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        frame.appendChild(img);

        const popover = document.createElement('div');
        popover.className = 'lb-popover';
        popover.hidden = true;

        const popClose = document.createElement('button');
        popClose.type = 'button';
        popClose.className = 'lb-pop-close';
        popClose.setAttribute('aria-label', 'Close piece preview');
        popClose.textContent = '×';
        popClose.addEventListener('click', (e) => {
          e.stopPropagation();
          closePopover();
        });
        popover.appendChild(popClose);

        const popImg = document.createElement('img');
        popImg.alt = `${edit.title} piece preview`;
        popImg.width = 58;
        popImg.height = 74;
        popImg.referrerPolicy = 'no-referrer';
        popover.appendChild(popImg);

        const popCopy = document.createElement('div');
        popCopy.className = 'lb-pop-copy';
        const popTitle = document.createElement('p');
        popTitle.className = 'lb-pop-title';
        const popPrice = document.createElement('p');
        popCopy.appendChild(popTitle);
        popCopy.appendChild(popPrice);
        popover.appendChild(popCopy);

        const popActions = document.createElement('div');
        popActions.className = 'lb-pop-actions';
        const popQv = document.createElement('button');
        popQv.type = 'button';
        popQv.className = 'lb-pop-qv';
        popQv.textContent = 'Quick View';
        const popAdd = document.createElement('button');
        popAdd.type = 'button';
        popAdd.className = 'lb-pop-add';
        popAdd.textContent = 'Add to bag';
        popActions.appendChild(popQv);
        popActions.appendChild(popAdd);
        popover.appendChild(popActions);

        let activeItemId = null;

        popQv.addEventListener('click', () => {
          if (!activeItemId) return;
          const trigger = openTrigger;
          closePopover();
          QuickViewModal.open(activeItemId, { triggerEl: trigger });
        });

        popAdd.addEventListener('click', () => {
          if (!activeItemId) return;
          const item = ITEM_BY_ID.get(activeItemId);
          const defVar = getDefaultVariant(item);
          if (!defVar) return;
          StylingBag.add([{ id: defVar.id, quantity: 1 }]);
          popAdd.textContent = 'Added ✓';
          window.setTimeout(() => {
            popAdd.textContent = 'Add to bag';
          }, 1400);
        });

        for (const hotspot of edit.hotspots) {
          const item = ITEM_BY_ID.get(hotspot.id);
          if (!item) continue;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'lb-hotspot';
          btn.style.left = `${hotspot.x}%`;
          btn.style.top = `${hotspot.y}%`;
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-label', `Inspect ${item.name}`);

          const dot = document.createElement('span');
          dot.className = 'lb-hotspot-dot';
          dot.textContent = String(hotspot.num);
          btn.appendChild(dot);

          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isSame = openTrigger === btn && openPopover === popover && !popover.hidden;
            closePopover();
            if (isSame) return;

            activeItemId = item.id;
            popImg.src = item.image;
            applyImgFramingClass(popImg, item.image);
            popImg.alt = item.name;
            popTitle.textContent = item.name;
            popPrice.textContent = `${moneyFmt.format(item.price)} · ${item.brand || 'Atelier'}`;
            popAdd.textContent = 'Add to bag';

            popover.hidden = false;
            btn.setAttribute('aria-expanded', 'true');
            openPopover = popover;
            openTrigger = btn;
          });

          frame.appendChild(btn);
        }

        frame.appendChild(popover);
        card.appendChild(frame);

        const meta = document.createElement('div');
        meta.className = 'lb-meta';
        const copy = document.createElement('div');
        const eyebrow = document.createElement('span');
        eyebrow.className = 'lb-eyebrow';
        eyebrow.textContent = edit.eyebrow;
        const title = document.createElement('h3');
        title.className = 'lb-title';
        title.textContent = edit.title;
        const caption = document.createElement('p');
        caption.className = 'lb-caption';
        caption.textContent = edit.caption;
        copy.appendChild(eyebrow);
        copy.appendChild(title);
        copy.appendChild(caption);

        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'sf-link-btn';
        jumpBtn.dataset.rwSwitchScroll = edit.gender;
        jumpBtn.textContent = edit.gender === 'women' ? 'Shop Women’s Runway' : 'Shop Men’s Runway';

        meta.appendChild(copy);
        meta.appendChild(jumpBtn);
        card.appendChild(meta);

        gridEl.appendChild(card);
      }
    }

    function init() {
      render();

      document.addEventListener('click', (e) => {
        if (openPopover && e.target instanceof Element && !openPopover.contains(e.target)) {
          closePopover();
        }
        const switchBtn = e.target instanceof Element ? e.target.closest('[data-rw-switch-scroll]') : null;
        if (switchBtn) {
          const rw = document.getElementById('runway');
          if (rw && typeof rw.setGender === 'function') {
            rw.setGender(switchBtn.dataset.rwSwitchScroll);
          }
          if (rw) {
            rw.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && openPopover) {
          closePopover();
        }
      });
    }

    return { init };
  })();

  LookbookShowcase.init();

  const StorefrontCatalog = (() => {
    const ORDER_LABELS = {
      1: '01 · Footwear',
      2: '02 · Trousers, Skirts & Denim',
      3: '03 · Base Layers & Tees',
      4: '04 · Coats & Knitwear',
      5: '05 · Bags & Headwear',
    };

    const gridEl = document.querySelector('[data-sf-grid]');
    const countEl = document.querySelector('[data-sf-count]');
    const editionEl = document.querySelector('[data-sf-active-edition]');
    const genderButtons = Array.from(document.querySelectorAll('[data-sf-gender]'));
    const savedOnlyBtn = document.querySelector('[data-sf-saved-only]');
    const filterButtons = Array.from(document.querySelectorAll('[data-sf-filter]'));
    const searchInput = document.querySelector('[data-sf-search]');
    const searchClearBtn = document.querySelector('[data-sf-search-clear]');
    const sortSelect = document.querySelector('[data-sf-sort]');
    const dispatchForm = document.getElementById('dispatch-form');
    const dispatchInput = document.getElementById('dispatch-email');
    const dispatchStatus = document.getElementById('dispatch-status');

    let activeGender = 'all';
    let savedOnly = false;
    let activeFilter = 'all';
    let searchQuery = '';
    let sortBy = 'featured';
    const cardSwatchState = new Map();

    function syncControlButtons() {
      genderButtons.forEach((btn) => {
        const isOn = btn.dataset.sfGender === activeGender;
        btn.classList.toggle('is-active', isOn);
        btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      });
      if (savedOnlyBtn) {
        savedOnlyBtn.classList.toggle('is-active', savedOnly);
        savedOnlyBtn.setAttribute('aria-pressed', savedOnly ? 'true' : 'false');
      }
      filterButtons.forEach((btn) => {
        const isOn = btn.dataset.sfFilter === activeFilter;
        btn.classList.toggle('is-active', isOn);
        btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      });
    }

    function renderGrid(filterGroup = activeFilter) {
      if (!gridEl) return;
      activeFilter = filterGroup || 'all';

      const items = queryCollectionItems(ALL_COLLECTION_ITEMS, {
        filterGroup: activeFilter,
        gender: activeGender,
        wishlistIds: WishlistStore.getSet(),
        savedOnly,
        searchQuery,
        sortBy,
      });

      syncControlButtons();

      if (searchClearBtn) {
        searchClearBtn.hidden = searchQuery.trim().length === 0;
      }

      if (countEl) {
        countEl.textContent = `${items.length} ${items.length === 1 ? 'piece' : 'pieces'}`;
      }

      if (editionEl) {
        const genderLabel =
          activeGender === 'women'
            ? 'Women’s Edition'
            : activeGender === 'men'
              ? 'Men’s Edition'
              : 'All Editions';
        const savedSuffix = savedOnly ? ' · Saved Only' : '';
        editionEl.textContent = `Showing: ${genderLabel}${savedSuffix} · ${items.length} ${items.length === 1 ? 'piece' : 'pieces'}`;
      }

      gridEl.textContent = '';

      if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sf-empty';
        const msg = document.createElement('p');
        if (savedOnly) {
          msg.textContent = 'No saved items match the active filters.';
        } else if (searchQuery.trim()) {
          msg.textContent = `No archive pieces match "${searchQuery.trim()}".`;
        } else {
          msg.textContent = 'No pieces match the selected filters.';
        }
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'sf-reset-btn';
        resetBtn.textContent = 'Reset filters';
        resetBtn.addEventListener('click', () => {
          activeGender = 'all';
          savedOnly = false;
          searchQuery = '';
          sortBy = 'featured';
          if (searchInput) searchInput.value = '';
          if (sortSelect) sortSelect.value = 'featured';
          renderGrid('all');
        });
        empty.appendChild(msg);
        empty.appendChild(resetBtn);
        gridEl.appendChild(empty);
        return;
      }

      for (const item of items) {
        const swatches = Array.isArray(item.swatches) ? item.swatches : [];
        let colorIdx = cardSwatchState.get(item.id) || 0;
        if (!swatches[colorIdx]) colorIdx = 0;
        const activeSwatch = swatches[colorIdx] || null;
        const primarySrc = (activeSwatch && activeSwatch.image) || item.image;

        const card = document.createElement('article');
        card.className = 'sf-card';
        card.dataset.sfItemId = item.id;

        const media = document.createElement('div');
        media.className = 'sf-card-media';

        const mediaLink = document.createElement('a');
        mediaLink.href = `/products/${encodeURIComponent(item.id)}`;
        mediaLink.dataset.spaLink = '';
        mediaLink.className = 'sf-card-media-link';
        mediaLink.setAttribute('aria-label', `View ${item.name} details`);

        const img = document.createElement('img');
        img.src = primarySrc;
        applyImgFramingClass(img, primarySrc);
        if (activeSwatch && activeSwatch.mediaFilter) {
          img.style.filter = activeSwatch.mediaFilter;
        }
        img.alt = item.name;
        img.width = 640;
        img.height = 800;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener(
          'error',
          () => {
            media.classList.add('is-img-fallback');
            const fallbackLabel = document.createElement('span');
            fallbackLabel.className = 'sf-img-fallback-label';
            fallbackLabel.textContent = item.name;
            media.appendChild(fallbackLabel);
          },
          { once: true }
        );
        mediaLink.appendChild(img);

        if (item.hoverImage && item.hoverImage !== primarySrc && !(activeSwatch && activeSwatch.isColorPreview)) {
          media.classList.add('is-has-hover');
          const hoverImg = document.createElement('img');
          hoverImg.className = 'sf-card-img-hover';
          hoverImg.src = item.hoverImage;
          applyImgFramingClass(hoverImg, item.hoverImage);
          hoverImg.alt = `${item.name} — alternate fit`;
          hoverImg.setAttribute('aria-hidden', 'true');
          hoverImg.width = 640;
          hoverImg.height = 800;
          hoverImg.loading = 'lazy';
          hoverImg.decoding = 'async';
          hoverImg.referrerPolicy = 'no-referrer';
          mediaLink.appendChild(hoverImg);
        }

        media.appendChild(mediaLink);

        const wishBtn = document.createElement('button');
        wishBtn.type = 'button';
        wishBtn.className = 'sf-wishlist-btn';
        wishBtn.dataset.wishlistBtn = item.id;
        const isSaved = WishlistStore.has(item.id);
        wishBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
        wishBtn.setAttribute('aria-label', isSaved ? `Remove ${item.name} from saved` : `Save ${item.name} to wishlist`);
        wishBtn.appendChild(createHeartSvg());
        wishBtn.addEventListener('click', () => {
          const added = WishlistStore.toggle(item.id);
          StylingBag.showToast(added ? 'Piece saved to wishlist' : 'Removed from saved');
          if (savedOnly) renderGrid(activeFilter);
        });
        media.appendChild(wishBtn);

        const qvBtn = document.createElement('button');
        qvBtn.type = 'button';
        qvBtn.className = 'sf-quickview-btn';
        qvBtn.textContent = 'Quick View';
        qvBtn.addEventListener('click', () => {
          QuickViewModal.open(item.id, {
            colorIndex: cardSwatchState.get(item.id) || 0,
            triggerEl: qvBtn,
          });
        });
        media.appendChild(qvBtn);

        card.appendChild(media);

        const body = document.createElement('div');
        body.className = 'sf-card-body';

        const kicker = document.createElement('span');
        kicker.className = 'sf-card-kicker';
        const genderTag = item.gender === 'women' ? 'Women' : 'Men';
        kicker.textContent = `${genderTag} · ${ORDER_LABELS[item.orderRank] || 'Archive Piece'}`;
        body.appendChild(kicker);

        const top = document.createElement('div');
        top.className = 'sf-card-top';
        const title = document.createElement('h3');
        title.className = 'sf-card-title';
        const titleLink = document.createElement('a');
        titleLink.href = `/products/${encodeURIComponent(item.id)}`;
        titleLink.dataset.spaLink = '';
        titleLink.className = 'sf-card-title-link';
        titleLink.textContent = item.name;
        title.appendChild(titleLink);
        const price = document.createElement('span');
        price.className = 'sf-card-price';
        price.textContent = moneyFmt.format(item.price);
        top.appendChild(title);
        top.appendChild(price);
        body.appendChild(top);

        const sub = document.createElement('p');
        sub.className = 'sf-card-sub';
        sub.textContent = item.type || item.brand || '';
        body.appendChild(sub);

        if (swatches.length > 0) {
          const swatchRow = document.createElement('div');
          swatchRow.className = 'sf-swatch-row';

          const swatchesWrap = document.createElement('div');
          swatchesWrap.className = 'sf-swatches';
          const colorText = document.createElement('span');
          colorText.className = 'sf-color-label';
          colorText.textContent = activeSwatch
            ? (activeSwatch.isColorPreview ? `${activeSwatch.name} (preview)` : activeSwatch.name)
            : '';

          swatches.forEach((sw, idx) => {
            const sBtn = document.createElement('button');
            sBtn.type = 'button';
            sBtn.className = `sf-swatch-btn${idx === colorIdx ? ' is-active' : ''}`;
            sBtn.style.backgroundColor = sw.hex;
            sBtn.setAttribute('aria-label', `${item.name} colorway ${sw.name}`);
            sBtn.setAttribute('aria-pressed', idx === colorIdx ? 'true' : 'false');
            sBtn.addEventListener('click', () => {
              cardSwatchState.set(item.id, idx);
              swatchesWrap.querySelectorAll('.sf-swatch-btn').forEach((b, bi) => {
                b.classList.toggle('is-active', bi === idx);
                b.setAttribute('aria-pressed', bi === idx ? 'true' : 'false');
              });
              colorText.textContent = sw.isColorPreview ? `${sw.name} (preview)` : sw.name;
              const nextSrc = sw.image || item.image;
              if (nextSrc) {
                img.src = nextSrc;
                applyImgFramingClass(img, nextSrc);
              }
              img.style.filter = sw.mediaFilter || '';
              media.classList.toggle(
                'is-has-hover',
                Boolean(item.hoverImage && item.hoverImage !== nextSrc && !sw.isColorPreview && media.querySelector('.sf-card-img-hover'))
              );
            });
            swatchesWrap.appendChild(sBtn);
          });

          swatchRow.appendChild(swatchesWrap);
          swatchRow.appendChild(colorText);
          body.appendChild(swatchRow);
        }

        const controls = document.createElement('div');
        controls.className = 'sf-card-controls sf-card-controls--compact';

        const availVariants = Array.isArray(item.variants) ? item.variants.filter((v) => v.a) : [];
        const recVar = getDefaultVariant(item);

        if (availVariants.length <= 1 && availVariants[0]) {
          const singleVar = availVariants[0];
          const singleRow = document.createElement('div');
          singleRow.className = 'sf-card-compact-bar';

          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'sf-add-btn';
          addBtn.textContent = `Add · ${singleVar.o.join(' / ')}`;
          let addedTimer = 0;
          addBtn.addEventListener('click', () => {
            const curIdx = cardSwatchState.get(item.id) || 0;
            const curColor = swatches[curIdx] ? swatches[curIdx].name : '';
            StylingBag.add([{ id: singleVar.id, quantity: 1, color: curColor }]);
            addBtn.textContent = 'Added ✓';
            addBtn.classList.add('is-added');
            if (addedTimer) clearTimeout(addedTimer);
            addedTimer = window.setTimeout(() => {
              addBtn.textContent = `Add · ${singleVar.o.join(' / ')}`;
              addBtn.classList.remove('is-added');
              addedTimer = 0;
            }, 1600);
          });

          const qvTextBtn = document.createElement('button');
          qvTextBtn.type = 'button';
          qvTextBtn.className = 'sf-guide-btn';
          qvTextBtn.textContent = 'Quick View';
          qvTextBtn.addEventListener('click', () => {
            QuickViewModal.open(item.id, {
              colorIndex: cardSwatchState.get(item.id) || 0,
              triggerEl: qvTextBtn,
            });
          });

          singleRow.appendChild(addBtn);
          singleRow.appendChild(qvTextBtn);
          controls.appendChild(singleRow);
        } else {
          const compactBar = document.createElement('div');
          compactBar.className = 'sf-card-compact-bar';

          const selectToggleBtn = document.createElement('button');
          selectToggleBtn.type = 'button';
          selectToggleBtn.className = 'sf-select-toggle-btn';
          selectToggleBtn.setAttribute('aria-expanded', 'false');
          selectToggleBtn.textContent = 'Select size';

          const qvTextBtn = document.createElement('button');
          qvTextBtn.type = 'button';
          qvTextBtn.className = 'sf-guide-btn';
          qvTextBtn.textContent = 'Quick View';
          qvTextBtn.addEventListener('click', () => {
            QuickViewModal.open(item.id, {
              colorIndex: cardSwatchState.get(item.id) || 0,
              triggerEl: qvTextBtn,
            });
          });

          compactBar.appendChild(selectToggleBtn);
          compactBar.appendChild(qvTextBtn);
          controls.appendChild(compactBar);

          const drawer = document.createElement('div');
          drawer.className = 'sf-card-size-drawer';
          drawer.hidden = true;

          const sizeSelect = document.createElement('select');
          sizeSelect.className = 'sf-size-select';
          sizeSelect.setAttribute('aria-label', `Select ${item.optionLabel || 'Size'} for ${item.name}`);

          const placeholderOpt = document.createElement('option');
          placeholderOpt.value = '';
          const recText = recVar ? recVar.o.join(' / ') : '';
          placeholderOpt.textContent = recText
            ? `Choose ${item.optionLabel || 'size'} (fit: ${recText})`
            : `Choose ${item.optionLabel || 'size'}…`;
          sizeSelect.appendChild(placeholderOpt);

          for (const v of availVariants) {
            const opt = document.createElement('option');
            opt.value = String(v.id);
            opt.textContent = `${item.optionLabel ? `${item.optionLabel} ` : ''}${v.o.join(' / ')}`;
            sizeSelect.appendChild(opt);
          }

          const drawerStatus = document.createElement('p');
          drawerStatus.className = 'sf-size-error';
          drawerStatus.hidden = true;

          sizeSelect.addEventListener('change', () => {
            if (sizeSelect.value) {
              drawerStatus.hidden = true;
              sizeSelect.classList.remove('is-invalid');
            }
          });

          const addBtn = document.createElement('button');
          addBtn.type = 'button';
          addBtn.className = 'sf-add-btn';
          addBtn.textContent = 'Add to bag';
          let addedTimer = 0;
          addBtn.addEventListener('click', () => {
            if (!sizeSelect.value) {
              drawerStatus.textContent = `Please choose a ${(item.optionLabel || 'size').toLowerCase()} first.`;
              drawerStatus.hidden = false;
              sizeSelect.classList.add('is-invalid');
              sizeSelect.focus();
              return;
            }
            const variantId = Number(sizeSelect.value);
            if (!Number.isSafeInteger(variantId)) return;
            const curIdx = cardSwatchState.get(item.id) || 0;
            const curColor = swatches[curIdx] ? swatches[curIdx].name : '';
            StylingBag.add([{ id: variantId, quantity: 1, color: curColor }]);
            addBtn.textContent = 'Added ✓';
            addBtn.classList.add('is-added');
            if (addedTimer) clearTimeout(addedTimer);
            addedTimer = window.setTimeout(() => {
              addBtn.textContent = 'Add to bag';
              addBtn.classList.remove('is-added');
              addedTimer = 0;
            }, 1600);
          });

          const guideBtn = document.createElement('button');
          guideBtn.type = 'button';
          guideBtn.className = 'sf-guide-btn';
          guideBtn.dataset.sfSizeGuide = item.sizeGuide || 'apparel';
          guideBtn.textContent = 'Size Guide';
          guideBtn.addEventListener('click', () => {
            SizeGuideModal.open(item.sizeGuide || 'apparel', guideBtn);
          });

          const drawerActions = document.createElement('div');
          drawerActions.className = 'sf-drawer-actions';
          drawerActions.appendChild(addBtn);
          drawerActions.appendChild(guideBtn);

          drawer.appendChild(sizeSelect);
          drawer.appendChild(drawerActions);
          drawer.appendChild(drawerStatus);
          controls.appendChild(drawer);

          selectToggleBtn.addEventListener('click', () => {
            const nextOpen = drawer.hidden;
            drawer.hidden = !nextOpen;
            selectToggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
            selectToggleBtn.textContent = nextOpen ? 'Close sizing' : 'Select size';
            if (nextOpen) {
              sizeSelect.focus();
            }
          });
        }

        body.appendChild(controls);
        card.appendChild(body);
        gridEl.appendChild(card);
      }

      WishlistStore.syncUI();
    }

    function init() {
      if (gridEl) {
        renderGrid('all');
      }

      window.addEventListener('atelier:genderchange', (e) => {
        const nextGender = e && e.detail && e.detail.gender;
        if (nextGender === 'women' || nextGender === 'men') {
          activeGender = nextGender;
          renderGrid(activeFilter);
        }
      });

      genderButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          activeGender = btn.dataset.sfGender || 'all';
          renderGrid(activeFilter);
        });
      });

      if (savedOnlyBtn) {
        savedOnlyBtn.addEventListener('click', () => {
          savedOnly = !savedOnly;
          renderGrid(activeFilter);
        });
      }

      filterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          renderGrid(btn.dataset.sfFilter || 'all');
        });
      });

      if (searchInput) {
        searchInput.addEventListener('input', () => {
          searchQuery = searchInput.value;
          renderGrid(activeFilter);
        });
      }

      if (searchClearBtn && searchInput) {
        searchClearBtn.addEventListener('click', () => {
          searchQuery = '';
          searchInput.value = '';
          renderGrid(activeFilter);
          searchInput.focus();
        });
      }

      if (sortSelect) {
        sortSelect.addEventListener('change', () => {
          sortBy = sortSelect.value || 'featured';
          renderGrid(activeFilter);
        });
      }

      WishlistStore.onChange(() => {
        if (savedOnly) renderGrid(activeFilter);
      });

      document.querySelectorAll('[data-sf-filter-jump]').forEach((trigger) => {
        trigger.addEventListener('click', (e) => {
          e.preventDefault();
          const targetFilter = trigger.dataset.sfFilterJump || 'all';
          searchQuery = '';
          savedOnly = false;
          if (searchInput) searchInput.value = '';
          renderGrid(targetFilter);
          const colSection = document.getElementById('collection');
          if (colSection) {
            colSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });

      document.querySelectorAll('[data-sf-guide-jump]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
          SizeGuideModal.open(trigger.dataset.sfGuideJump || 'apparel', trigger);
        });
      });

      document.querySelectorAll('[data-sf-guide-category]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
          const cat = trigger.dataset.sfGuideCategory || 'apparel';
          const activeEdition = document.querySelector('.header-gender-btn.is-active')?.dataset.rwGender || activeGender;
          const hint = activeEdition === 'men' ? cat : `women-${cat}`;
          SizeGuideModal.open(hint, trigger);
        });
      });

      document.querySelectorAll('[data-sf-guide-auto]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
          const activeEdition = document.querySelector('.header-gender-btn.is-active')?.dataset.rwGender || activeGender;
          const hint = activeEdition === 'men' ? 'apparel' : 'women-apparel';
          SizeGuideModal.open(hint, trigger);
        });
      });

      document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener('click', (e) => {
          const id = anchor.getAttribute('href');
          if (!id || id === '#') return;
          const targetEl = document.querySelector(id);
          if (!targetEl) return;
          e.preventDefault();
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });

      if (dispatchForm && dispatchInput && dispatchStatus) {
        dispatchForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const value = dispatchInput.value.trim();
          const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
          if (!valid) {
            dispatchStatus.textContent = 'Please enter a valid email address for the Atelier Dispatch.';
            dispatchStatus.classList.add('is-error');
            dispatchInput.focus();
            return;
          }
          dispatchStatus.classList.remove('is-error');
          dispatchStatus.textContent = `Confirmed for ${value} — private access to next season drops will arrive by email.`;
          dispatchForm.reset();
        });
      }
    }

    function setFilterState(next = {}) {
      if (next.gender === 'all' || next.gender === 'women' || next.gender === 'men') {
        activeGender = next.gender;
      }
      if (typeof next.filter === 'string') {
        activeFilter = next.filter || 'all';
      }
      if (typeof next.sort === 'string') {
        sortBy = next.sort || 'featured';
        if (sortSelect) sortSelect.value = sortBy;
      }
      if (typeof next.q === 'string') {
        searchQuery = next.q;
        if (searchInput) searchInput.value = searchQuery;
      }
      renderGrid(activeFilter);
    }

    function getFilterState() {
      return { gender: activeGender, filter: activeFilter, sortBy, searchQuery };
    }

    return { init, renderGrid, setFilterState, getFilterState };
  })();

  StorefrontCatalog.init();

  const ThemePresetManager = (() => {
    function refreshRunwayBundles() {
      const rwEl = document.getElementById('runway');
      if (!rwEl) return;
      const gender = typeof rwEl.getState === 'function' ? rwEl.getState().gender : 'women';
      const looks = getLooksByGender(gender);
      const rate = getActiveBundleDiscountRate();
      const pct = formatDiscountPercent(rate);

      rwEl.querySelectorAll('.rw__look-panel').forEach((panel, idx) => {
        const look = looks[idx];
        if (!look) return;
        const pricing = computeLookBundlePricing(look.products, ALL_COLLECTION_ITEMS, rate);
        const noteEl = panel.querySelector('[data-rw-bundle-note]');
        const subEl = panel.querySelector('[data-rw-bundle-subtotal]');
        const totEl = panel.querySelector('[data-rw-bundle-total]');
        const ctaMEl = panel.querySelector('[data-rw-cta-m]');
        if (noteEl) noteEl.textContent = `Save ${pct} on complete styling`;
        if (subEl) subEl.textContent = moneyFmt.format(pricing.subtotal);
        if (totEl) totEl.textContent = moneyFmt.format(pricing.bundleTotal);
        if (ctaMEl) ctaMEl.textContent = `Add Look 0${idx + 1} · ${moneyFmt.format(pricing.bundleTotal)}`;
      });

      const bagIntroNote = document.querySelector('#bag-cart-view > .bag-note');
      if (bagIntroNote) {
        bagIntroNote.textContent = `Your curated shortlist. Add a complete runway look to unlock ${pct} Full Look Edit savings automatically.`;
      }
    }

    function syncButtons() {
      document.querySelectorAll('[data-atelier-preset]').forEach((btn) => {
        const active = btn.dataset.atelierPreset === activeThemePreset.id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      document.querySelectorAll('[data-atelier-preset-desc]').forEach((el) => {
        el.textContent = activeThemePreset.description || '';
      });
    }

    function setPreset(presetId, { syncGrade = true } = {}) {
      const resolvedId = resolveThemePreset(presetId);
      activeThemePreset = getThemePreset(resolvedId);
      try {
        localStorage.setItem(THEME_PRESET_STORAGE_KEY, activeThemePreset.id);
      } catch {
        // ignore
      }
      applyThemePresetTokens(activeThemePreset);
      syncButtons();
      AnnouncementBar.setMessages(getAnnouncementMessages(activeThemePreset));
      refreshRunwayBundles();
      StylingBag.refresh();

      if (syncGrade) {
        const rwEl = document.getElementById('runway');
        if (rwEl && typeof rwEl.setGrade === 'function' && activeThemePreset.defaultGrade) {
          rwEl.setGrade(activeThemePreset.defaultGrade);
        }
      }
    }

    function init() {
      const presetContainers = Array.from(document.querySelectorAll('[data-atelier-preset-bar], [data-atelier-preset-group]'));
      for (const container of presetContainers) {
        const groupKind = container.dataset.atelierPresetGroup || 'hero';
        const btnClass =
          groupKind === 'hero'
            ? 'rw__preset-btn'
            : groupKind === 'footer'
              ? 'sf-footer-theme-btn'
              : 'studio-option-btn';
        container.textContent = '';
        for (const preset of THEME_PRESETS) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = btnClass;
          btn.dataset.atelierPreset = preset.id;
          btn.title = preset.description;
          btn.textContent = preset.label;
          btn.setAttribute('aria-pressed', preset.id === activeThemePreset.id ? 'true' : 'false');
          if (preset.id === activeThemePreset.id) btn.classList.add('is-active');
          btn.addEventListener('click', () => setPreset(preset.id, { syncGrade: true }));
          container.appendChild(btn);
        }
      }
      applyThemePresetTokens(activeThemePreset);
      syncButtons();
      refreshRunwayBundles();
      StylingBag.refresh();

      const rwEl = document.getElementById('runway');
      if (rwEl) {
        rwEl.addEventListener('click', (e) => {
          if (e.target instanceof Element && e.target.closest('[data-rw-gender]')) {
            requestAnimationFrame(refreshRunwayBundles);
          }
        });
        window.addEventListener('atelier:genderchange', () => {
          requestAnimationFrame(refreshRunwayBundles);
        });
      }
    }

    return { init, setPreset, getActivePreset: () => activeThemePreset };
  })();

  const StudioPresetsSheet = (() => {
    const openBtn = document.getElementById('open-studio-presets');
    const closeBtn = document.getElementById('close-studio-presets');
    const dialog = document.getElementById('studio-presets-dialog');

    function close() {
      if (dialog && dialog.open) dialog.close();
      if (openBtn) openBtn.focus();
    }

    function init() {
      if (!openBtn || !dialog) return;
      openBtn.addEventListener('click', () => {
        if (!dialog.open) {
          dialog.showModal();
        }
      });
      if (closeBtn) {
        closeBtn.addEventListener('click', close);
      }
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
          close();
        }
      });
    }

    return { init };
  })();

  ThemePresetManager.init();
  StudioPresetsSheet.init();
  AuthStore.hydrate();

  window.__atelierBridge = {
    openQuickView: (id, opts) => QuickViewModal.open(id, opts),
    openSizeGuide: (hint, triggerEl) => SizeGuideModal.open(hint, triggerEl),
    openBagDrawer: (tab) => StylingBag.openDrawer(tab),
    addToBag: (items) => StylingBag.add(items),
    showToast: (msg) => StylingBag.showToast(msg),
    getBundleDiscountRate: () => getActiveBundleDiscountRate(),
    getActivePreset: () => activeThemePreset,
    setThemePreset: (id) => ThemePresetManager.setPreset(id, { syncGrade: true }),
    auth: AuthStore,
    wishlist: WishlistStore,
    savedLooks: SavedLooksStore,
    catalog: StorefrontCatalog,
    getRunwayEl: () => document.getElementById('runway'),
    getDefaultVariant,
    moneyFmt,
    applyImgFramingClass,
  };
})();
