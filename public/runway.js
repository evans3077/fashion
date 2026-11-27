import { resolveSizeGuideCategory, getSizeGuideChart } from './size-guide.js';
import { ALLOWED_HOST, CATALOG_DATA, computeBagTotals, queryCollectionItems } from './catalog.js';
import { DEFAULT_GRADE, getLookGradePreset, resolveLookGrade } from './look-filters.js';

(() => {
  'use strict';

  const STORAGE_KEY = 'runway-styling-bag-v3';
  const GRADE_STORAGE_KEY = 'runway-model-grade-v1';

  const moneyFmt = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  });

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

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

  const StylingBag = (() => {
    let entries = [];
    let variantIndex = null;
    let toastTimer = null;

    const dialog = document.getElementById('bag-dialog');
    const openBtn = document.getElementById('open-bag');
    const closeBtn = document.getElementById('close-bag');
    const itemsEl = document.getElementById('bag-items');
    const totalEl = document.getElementById('bag-total');
    const exportBtn = document.getElementById('export-bag');
    const copyBtn = document.getElementById('copy-bag');
    const clearBtn = document.getElementById('clear-bag');
    const statusEl = document.getElementById('bag-status');

    function ensureCatalog() {
      if (!variantIndex) {
        variantIndex = validateCatalog(CATALOG_DATA);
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
          .map((e) => ({ id: e.id, quantity: e.quantity }));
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

    function render() {
      updateCounters();
      if (!itemsEl || !totalEl || !exportBtn) return;

      const { variantMap } = ensureCatalog();
      itemsEl.textContent = '';

      if (entries.length === 0) {
        const p = document.createElement('p');
        p.className = 'bag-note';
        p.textContent = 'Your styling bag is empty. Choose a size beside a piece to save it.';
        itemsEl.appendChild(p);
        totalEl.textContent = '';
        exportBtn.disabled = true;
        if (copyBtn) copyBtn.disabled = true;
        if (clearBtn) clearBtn.disabled = true;
        return;
      }

      for (const entry of entries) {
        const found = variantMap.get(entry.id);
        if (!found) continue;
        const { item, variant } = found;
        const sizeLabel = variant.o.join(' / ');

        const isAnchor = typeof item.url === 'string' && item.url.startsWith('#');
        let resolvedUrl = item.url;
        if (!isAnchor) {
          const parsedUrl = new URL(item.url);
          if (parsedUrl.hostname !== ALLOWED_HOST) {
            throw new Error('Invalid product host');
          }
          resolvedUrl = parsedUrl.toString();
        }

        const row = document.createElement('div');
        row.className = 'bag-row';

        const img = document.createElement('img');
        img.src = item.image;
        img.alt = item.name;
        img.width = 60;
        img.height = 80;
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          img.classList.add('is-broken');
        }, { once: true });
        row.appendChild(img);

        const details = document.createElement('div');
        const title = document.createElement('h3');
        title.textContent = item.name;
        details.appendChild(title);

        const meta = document.createElement('p');
        meta.textContent = `Size ${sizeLabel} · ${moneyFmt.format(item.price)} each`;
        details.appendChild(meta);

        const controlsRow = document.createElement('div');
        controlsRow.className = 'bag-row-meta';

        const qtyStepper = document.createElement('div');
        qtyStepper.className = 'bag-qty';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.className = 'bag-qty-btn';
        decBtn.setAttribute('aria-label', `Decrease quantity of ${item.name}`);
        decBtn.textContent = '−';
        decBtn.addEventListener('click', () => {
          if (entry.quantity <= 1) {
            entries = entries.filter((e) => e.id !== entry.id);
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
        if (isAnchor) {
          link.textContent = 'View in archive collection';
          link.addEventListener('click', () => {
            if (dialog && dialog.open) dialog.close();
          });
        } else {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = 'View original piece ↗';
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
          entries = entries.filter((e) => e.id !== entry.id);
          save();
          render();
        });
        row.appendChild(removeBtn);

        itemsEl.appendChild(row);
      }

      const { count, subtotal } = computeBagTotals(entries, variantMap);
      totalEl.textContent = `${count} ${count === 1 ? 'piece' : 'pieces'} · Reference subtotal ${moneyFmt.format(subtotal)}`;
      exportBtn.disabled = false;
      if (copyBtn) copyBtn.disabled = false;
      if (clearBtn) clearBtn.disabled = false;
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
        const existing = entries.find((e) => e.id === req.id);
        if (existing) {
          existing.quantity = Math.min(20, existing.quantity + qty);
        } else if (entries.length < 50) {
          entries.push({ id: req.id, quantity: Math.min(20, qty) });
        }
      }
      save();
      render();
      showToast(items.length === 1 ? 'Piece saved to your styling bag' : 'Look saved to your styling bag');
    }

    function buildShortlistText() {
      const { variantMap } = ensureCatalog();
      const lines = [
        'RUNWAY — STYLING SHORTLIST',
        'Reference prices; no order or payment has been placed.',
        '',
      ];
      for (const entry of entries) {
        const found = variantMap.get(entry.id);
        if (!found) continue;
        const { item, variant } = found;
        const sizeLabel = variant.o.join(' / ');
        const resolvedUrl =
          typeof item.url === 'string' && item.url.startsWith('#')
            ? `${window.location.origin}/${item.url}`
            : item.url;
        lines.push(`${item.name} · Size ${sizeLabel} · Quantity ${entry.quantity}\n${resolvedUrl}`);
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

    function init() {
      entries = load();
      try {
        ensureCatalog();
      } catch {
        // Defer error until interaction
      }
      updateCounters();

      if (openBtn && dialog) {
        openBtn.addEventListener('click', () => {
          try {
            render();
            if (typeof dialog.showModal === 'function') {
              dialog.showModal();
            } else {
              dialog.setAttribute('open', '');
            }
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

      if (exportBtn) {
        exportBtn.addEventListener('click', exportShortlist);
      }
      if (copyBtn) {
        copyBtn.addEventListener('click', copyShortlist);
      }
      if (clearBtn) {
        clearBtn.addEventListener('click', clearBag);
      }
    }

    return { init, add };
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

      tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          renderCategory(tab.dataset.sgTab);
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
      this._cursorEl = this.querySelector('[data-rw-cursor]');
      this._liveEl = this.querySelector('[data-rw-live]');
      this._piecesEl = this.querySelector('[data-rw-pieces]');
      this._autoBtn = this.querySelector('[data-rw-auto]');
      this._panelEl = this.querySelector('.rw__panel');
      this._lbEl = this.querySelector('[data-rw-lb]');
      this._lbStage = this.querySelector('[data-rw-lb-stage]');
      this._lbKicker = this.querySelector('[data-rw-lb-kicker]');
      this._lbName = this.querySelector('[data-rw-lb-name]');

      this._ticks = Array.from(this.querySelectorAll('[data-rw-tick]'));
      this._panels = Array.from(this.querySelectorAll('[data-rw-panel]'));
      this._heroes = Array.from(this.querySelectorAll('[data-rw-hero]'));

      // Custom cursor only on desktop with fine hover
      if (!fineHover) {
        if (this._cursorEl) this._cursorEl.remove();
        this._cursorEl = null;
      } else {
        this.classList.add('rw--cursor');
      }

      // Clone queue bodies 0..5 into 6..11
      const originals = Array.from(this._actorsEl.querySelectorAll('[data-rw-model]'));
      for (let i = 0; i < BODY_COUNT - originals.length; i++) {
        const src = originals[i % originals.length];
        const clone = src.cloneNode(true);
        clone.setAttribute('data-rw-clone', '');
        clone.querySelectorAll('img').forEach((img) => {
          img.setAttribute('loading', 'lazy');
        });
        this._actorsEl.appendChild(clone);
      }

      const allBodies = Array.from(this._actorsEl.querySelectorAll('[data-rw-model]'));
      const startOffset = reduceMotion ? 0 : 1.15;

      this._bodies = allBodies.map((el, a) => ({
        el,
        hit: el.querySelector('.rw__hit'),
        lookIdx: a % N_LOOKS,
        w: 0,
        lastBlur: '',
        x: a + startOffset,
        g: a + startOffset,
        v: 0,
        trip: false,
        from: a + startOffset,
        lastGoal: a,
      }));

      // Image decode reveal
      const initDecode = (img) => {
        if (img.complete && img.naturalWidth > 0) {
          if (typeof img.decode === 'function') {
            img.decode().then(() => img.classList.add('is-decoded')).catch(() => {
              if (img.naturalWidth > 0) img.classList.add('is-decoded');
            });
          } else {
            img.classList.add('is-decoded');
          }
          return;
        }
        const onLoad = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(() => img.classList.add('is-decoded')).catch(() => {
              if (img.naturalWidth > 0) img.classList.add('is-decoded');
            });
          } else {
            img.classList.add('is-decoded');
          }
        };
        img.addEventListener('load', onLoad, { once: true });
      };

      this.querySelectorAll('[data-model-image]').forEach(initDecode);

      // Feet detection per look
      this._detectFeet();

      // Init pickers (compute initial variant without marking touched)
      this.querySelectorAll('.rw__item').forEach((card) => this._updatePicker(card, false));

      // State
      this._index = 0;
      this._target = 0;
      this._cur = -startOffset;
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

      // Setup observers and listeners
      this._cleanups = [];
      this._gradeBtns = Array.from(this.querySelectorAll('[data-rw-grade]'));
      this._initGradeFilter();
      this._setupListeners();

      // Initial measure & look setup (silent)
      this._measure();
      this._setIndex(0, true);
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

    _initGradeFilter() {
      let saved = DEFAULT_GRADE;
      try {
        saved = resolveLookGrade(localStorage.getItem(GRADE_STORAGE_KEY));
      } catch {
        saved = DEFAULT_GRADE;
      }
      this._applyGrade(saved, false);
    }

    _applyGrade(gradeId, announce = true) {
      const preset = getLookGradePreset(gradeId);
      this.dataset.grade = preset.id;
      this.style.setProperty('--rw-model-grade', preset.cssFilter);
      this.style.setProperty('--rw-c-stage', preset.stageBg);

      if (this._gradeBtns) {
        this._gradeBtns.forEach((btn) => {
          const isSelected = btn.dataset.rwGrade === preset.id;
          btn.classList.toggle('is-active', isSelected);
          btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        });
      }

      try {
        localStorage.setItem(GRADE_STORAGE_KEY, preset.id);
      } catch {
        // Ignore storage errors
      }

      if (announce && this._liveEl) {
        this._liveEl.textContent = `Lighting preset: ${preset.label} — ${preset.description}`;
      }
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
      this._isPhone = vw <= 749;

      if (wasPhone !== this._isPhone) {
        if (this._isPhone) {
          for (let a = 0; a < this._N; a++) {
            const b = this._bodies[a];
            const goal = ((a - this._target) % this._N + this._N) % this._N;
            b.x = goal;
            b.g = goal;
            b.v = 0;
            b.trip = false;
            b.lastGoal = goal;
          }
        } else if (!this._dragging) {
          this._cur = this._target;
          this._vel = 0;
        }
      }

      if (wasPhone && !this._isPhone && this._activeSheetCard) {
        this._closeMobileSheet(false);
      }

      if (this._isPhone) {
        const pct = clamp(Number(this.dataset.mheightVh || 109), 50, 120);
        const frameH = Math.round((this._latchedVH * pct) / 100);
        this.style.setProperty('--rw-frame-h', `${frameH}px`);
      } else {
        let headerH = 0;
        const headerSelectors = '.shopify-section-group-header-group, #shopify-section-header, #shopify-section-announcement-bar';
        document.querySelectorAll(headerSelectors).forEach((el) => {
          if (!el.contains(this) && el.offsetHeight > 0) {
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

      if (!this._isPhone) {
        this._fs = 1.08;
        const modelH = Math.max(200, Math.round((H - 34 - 18) / 1.08));
        this._stage.style.setProperty('--rw-model-h', `${modelH}px`);
        this._stage.style.setProperty('--rw-fs', String(this._fs));
        const hx = 0.5 * W;
        const hy = 34;
        this._stage.style.setProperty('--rw-hx', `${hx}px`);
        this._stage.style.setProperty('--rw-hy', `${hy}px`);
        this.style.setProperty('--rw-ax', `${((hx / Math.max(1, W)) * 100).toFixed(2)}%`);
        this._unit = Math.max(120, 0.3 * W);
      } else {
        this._fs = 1;
        const modelH = Math.max(200, Math.round(H - 24 - 18));
        this._stage.style.setProperty('--rw-model-h', `${modelH}px`);
        this._stage.style.setProperty('--rw-fs', '1');
        const hx = 0.3 * W;
        const hy = 22;
        this._stage.style.setProperty('--rw-hx', `${hx}px`);
        this._stage.style.setProperty('--rw-hy', `${hy}px`);
        this.style.setProperty('--rw-ax', `${((hx / Math.max(1, W)) * 100).toFixed(2)}%`);
        this._unit = Math.max(90, W * 0.32 * 1.6);
      }

      for (const b of this._bodies) {
        b.w = b.el.offsetWidth || Math.round(H * 0.5625);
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
        for (let a = 0; a < this._N; a++) {
          const b = this._bodies[a];
          const goal = ((a - this._target) % this._N + this._N) % this._N;
          b.x = goal;
          b.g = goal;
          b.v = 0;
          b.trip = false;
          b.lastGoal = goal;
        }
      } else if (!this._isPhone) {
        // Ring mode spring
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
      } else {
        // Classic mode per-body spring
        const h = dt / 3;
        for (let a = 0; a < this._N; a++) {
          const b = this._bodies[a];
          const goal = ((a - this._target) % this._N + this._N) % this._N;

          if (Math.abs(goal - b.lastGoal) > this._N / 2 || (!b.trip && Math.abs(goal - b.x) > this._N / 2)) {
            b.trip = true;
            b.from = b.x;
          }
          b.lastGoal = goal;

          const tau = this._dragging ? 0.016 : b.trip ? 0.1 : 0.03 + 0.04 * Math.min(goal, 4);
          b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));

          for (let s = 0; s < 3; s++) {
            const acc = -this._K * (b.x - b.g) - this._C * b.v;
            b.v += acc * h;
            b.x += b.v * h;
          }

          if (b.trip && Math.abs(b.x - goal) < 0.02) {
            b.trip = false;
          }

          if (this._dragging || Math.abs(b.x - goal) > 0.0006 || Math.abs(b.v) > 0.0006) {
            moving = true;
          } else {
            b.x = goal;
            b.g = goal;
            b.v = 0;
          }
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

    _put(b, x, bottom, scale, opacity, blur, z) {
      if (x + (b.w * scale) / 2 < -4 || x - (b.w * scale) / 2 > this._W + 4) {
        opacity = 0;
      }
      b.el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(2)}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
      b.el.style.opacity = opacity.toFixed(3);
      b.el.style.zIndex = String(z);
      b.el.style.visibility = opacity < 0.01 ? 'hidden' : '';
      b.el.style.pointerEvents = opacity < 0.5 ? 'none' : '';
      const blurStr = blur <= 0.05 ? '' : `blur(${blur.toFixed(1)}px)`;
      if (b.lastBlur !== blurStr) {
        b.el.style.filter = blurStr;
        b.lastBlur = blurStr;
      }
    }

    _renderAll() {
      const W = this._W;
      const H = this._H;
      if (!W || !H) return;

      if (!this._isPhone) {
        // Ring mode
        const cx = 0.5 * W;
        const R = 0.62 * W;
        const P = 1.65 * W;
        const floor = H - 34;
        const horizon = 0.36 * H;
        const step = (2 * Math.PI) / this._N;

        for (let a = 0; a < this._N; a++) {
          let phi = ((a - this._cur) * step) % (2 * Math.PI);
          if (phi > Math.PI) phi -= 2 * Math.PI;
          if (phi <= -Math.PI) phi += 2 * Math.PI;

          const zDepth = R * (1 - Math.cos(phi));
          const persp = P / (P + zDepth);
          const sl = Math.abs(phi) / step;
          const scale = persp * (1 + (this._fs - 1) * clamp(1 - sl, 0, 1));
          const x = cx + R * Math.sin(phi) * persp;
          const feet = horizon + (floor - horizon) * persp;
          const bottom = H - feet;
          const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
          let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
          if (this._still && sl < 0.02) {
            opacity = 0;
          }
          const z = Math.round(scale * 1000);
          this._put(this._bodies[a], x, bottom, scale, opacity, blur, z);
        }
      } else {
        // Classic phone mode
        const ax = 0.3;
        const ay = 22;
        const sx = 0.32;
        const sy = 22;
        const sr = 0.76;
        const ex = 0.55;
        const d = 4;

        for (let a = 0; a < this._N; a++) {
          const b = this._bodies[a];
          const goal = ((a - this._target) % this._N + this._N) % this._N;
          let k = b.x;
          let e = -1;

          if (b.trip && Math.abs(goal - b.from) > 0.001) {
            const u = Math.abs(b.x - b.from) / Math.abs(goal - b.from);
            if (goal > b.from) {
              if (u < 0.5) {
                e = 2 * u * 1.4;
              } else {
                k = goal + 2 * (1 - u);
              }
            } else {
              if (u < 0.5) {
                k = b.from + 2 * u;
              } else {
                e = 2 * (1 - u) * 1.4;
              }
            }
          } else if (k < 0) {
            e = Math.min(-k, 1.4);
          }

          if (e >= 0) {
            const x = W * (ax - ex * e);
            const bottom = ay - 22 * e;
            const scale = 1 + 0.14 * e;
            const opacity = Math.max(0, 1 - 1.05 * e);
            const blur = 4 * Math.min(e, 1);
            this._put(b, x, bottom, scale, opacity, blur, 1100);
          } else {
            const x = W * (ax + sx * k);
            const bottom = ay + sy * k;
            const scale = Math.pow(sr, k);
            let opacity = k <= d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (4 - k));
            const blur = Math.min(0.9 * k, 3.2);
            const z = 1000 - Math.round(10 * k);
            if (this._still && Math.abs(k) < 0.02) {
              opacity = 0;
            }
            this._put(b, x, bottom, scale, opacity, blur, z);
          }
        }
      }
    }

    _getBodyRank(a) {
      if (!this._isPhone) {
        let r = ((a - Math.round(this._target)) % this._N + this._N) % this._N;
        if (r > this._N / 2) r -= this._N;
        return r;
      }
      return ((a - Math.round(this._target)) % this._N + this._N) % this._N;
    }

    _setIndex(i, silent = false) {
      const idx = ((i % this._N_LOOKS) + this._N_LOOKS) % this._N_LOOKS;
      this._index = idx;

      // Body accessibility
      const maxReach = this._isPhone ? 3 : 2;
      for (let a = 0; a < this._N; a++) {
        const b = this._bodies[a];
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

        // Replay sweep
        if (!this._reduceMotion && this._stage) {
          this._stage.classList.remove('is-sweep');
          void this._stage.offsetWidth;
          this._stage.classList.add('is-sweep');
        }

        // Live announcement
        const activeHero = this._heroes[idx];
        if (this._liveEl && activeHero) {
          this._liveEl.textContent = activeHero.dataset.label || '';
        }

        // Ticks
        this._ticks.forEach((tick, ti) => {
          tick.setAttribute('aria-current', ti === idx ? 'true' : 'false');
          tick.classList.toggle('is-past', ti < idx);
        });

        // Panels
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
      } else {
        this.style.setProperty('--rw-progress', ((idx + 1) / this._N_LOOKS).toFixed(3));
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
      this.querySelectorAll('.is-hot').forEach((el) => el.classList.remove('is-hot'));
    }

    _hot(n, scroll = false) {
      this._clearHot();
      const pinContainer = this._zoomed ? this._lbStage : this._heroes[this._index];
      if (pinContainer) {
        const pin = pinContainer.querySelector(`[data-rw-pin="${n}"]`);
        if (pin) pin.classList.add('is-hot');
      }
      const activePanel = this._panels[this._index];
      if (activePanel) {
        const card = activePanel.querySelector(`[data-rw-card="${n}"]`);
        if (card) {
          card.classList.add('is-hot');
          if (scroll) {
            this._revealCard(card);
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
        this._lbKicker.textContent = `${word} 0${this._index + 1}`;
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
      const picker = card.querySelector('[data-rw-picker]') || (this._activeSheetCard === card && this._sheetHost ? this._sheetHost.querySelector('[data-rw-picker]') : null);
      if (!picker) return;
      const variantsScript = picker.querySelector('[data-rw-variants]');
      if (!variantsScript) return;

      let variants;
      try {
        variants = JSON.parse(variantsScript.textContent || '[]');
      } catch {
        return;
      }

      const fieldsets = Array.from(picker.querySelectorAll('.rw__opt'));
      const selectedValues = fieldsets.map((fs) => {
        const checked = fs.querySelector('input[type="radio"]:checked');
        return checked ? checked.value : null;
      });

      const match = variants.find((v) =>
        selectedValues.every((val, idx) => val === null || v.o[idx] === val)
      );

      // Update pill availability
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

      if (match && match.a) {
        card.dataset.selected = String(match.id);
        delete card.dataset.soldout;
        if (confirmBtn) confirmBtn.disabled = false;
        if (confirmLabel) confirmLabel.textContent = confirmLabel.dataset.add || 'Add to bag';
      } else {
        delete card.dataset.selected;
        card.dataset.soldout = '1';
        if (confirmBtn) confirmBtn.disabled = true;
        if (confirmLabel) confirmLabel.textContent = this.dataset.msgSoldout || 'Sold out';
      }

      if (markTouched) {
        card.dataset.touched = '1';
      }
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
        StylingBag.add([{ id: variantId, quantity: 1 }]);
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
        if (Number.isSafeInteger(directId)) {
          ready.push({ card, id: directId });
        } else if (card.dataset.touched === '1' && Number.isSafeInteger(Number(card.dataset.selected))) {
          ready.push({ card, id: Number(card.dataset.selected) });
        } else {
          pending.push(card);
        }
      }

      if (ready.length > 0) {
        cta.classList.add('is-loading');
        ready.forEach(({ card }) => card.classList.add('is-loading'));
        try {
          StylingBag.add(ready.map(({ id }) => ({ id, quantity: 1 })));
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

      // 0. lighting / color grading preset
      const gradeBtn = target.closest('[data-rw-grade]');
      if (gradeBtn) {
        this._applyGrade(gradeBtn.dataset.rwGrade, true);
        return;
      }

      // 1. pick-close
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

      // 2. popup close button
      if (target.closest('[data-rw-zoom-close]')) {
        this._closeZoom();
        return;
      }

      // 3. click on popup backdrop or stage beside the model
      if (this._zoomed && this._lbEl && (target === this._lbEl || target === this._lbStage)) {
        this._closeZoom();
        return;
      }

      // 4. [data-rw-zoom]
      if (target.closest('[data-rw-zoom]')) {
        this._openZoom();
        return;
      }

      // 5. next
      if (target.closest('[data-rw-next]')) {
        this._next();
        return;
      }

      // 6. prev
      if (target.closest('[data-rw-prev]')) {
        this._prev();
        return;
      }

      // 7. tick
      const tick = target.closest('[data-rw-tick]');
      if (tick) {
        this._go(Number(tick.dataset.rwTick));
        return;
      }

      // 8. autoplay toggle
      if (target.closest('[data-rw-auto]')) {
        if (!this._playing) {
          this._engaged = false;
          this._play(true);
        } else {
          this._play(false);
        }
        return;
      }

      // 9. pin
      const pin = target.closest('[data-rw-pin]');
      if (pin) {
        this._engage();
        this._hot(Number(pin.dataset.rwPin), true);
        return;
      }

      // 10. queue body [data-rw-go]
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

      // 11. size guide
      const sizeGuideBtn = target.closest('[data-rw-size-guide]');
      if (sizeGuideBtn) {
        this._engage();
        SizeGuideModal.open(sizeGuideBtn.dataset.rwSizeGuide, sizeGuideBtn);
        return;
      }

      // 12. size confirm
      const confirmBtn = target.closest('[data-rw-confirm]');
      if (confirmBtn) {
        const card = this._activeSheetCard || confirmBtn.closest('.rw__item');
        if (card) this._confirmCard(card);
        return;
      }

      // 13. plus button
      const addBtn = target.closest('[data-rw-add]');
      if (addBtn) {
        const card = addBtn.closest('.rw__item');
        if (card && !card.classList.contains('is-added')) {
          this._openPicker(card, addBtn);
        }
        return;
      }

      // 14. add full look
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
      // Capture-phase click suppression after drag
      const onClickCapture = (e) => {
        if (performance.now() < this._suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      };
      this.addEventListener('click', onClickCapture, true);
      this._cleanups.push(() => this.removeEventListener('click', onClickCapture, true));

      // Delegated click handler
      const onClick = (e) => this._handleClick(e);
      this.addEventListener('click', onClick);
      this._cleanups.push(() => this.removeEventListener('click', onClick));

      // Panel engage + hover + hot link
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

      // Stage pointer drag + wheel + keyboard + cursor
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
          // Custom cursor tracking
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

      // Section-wide Escape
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

      // Window resize (debounced 120ms)
      const onResize = () => {
        if (this._resizeTimer) clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this._resizeTimer = 0;
          this._measure();
        }, 120);
      };
      window.addEventListener('resize', onResize);
      this._cleanups.push(() => window.removeEventListener('resize', onResize));

      // Document visibility change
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

  const StorefrontCatalog = (() => {
    const ORDER_LABELS = {
      1: '01 · Footwear',
      2: '02 · Trousers & Denim',
      3: '03 · Base Layer Tee',
      4: '04 · Knitwear & Fleece',
      5: '05 · Headwear',
    };

    const gridEl = document.querySelector('[data-sf-grid]');
    const countEl = document.querySelector('[data-sf-count]');
    const filterButtons = Array.from(document.querySelectorAll('[data-sf-filter]'));
    const searchInput = document.querySelector('[data-sf-search]');
    const searchClearBtn = document.querySelector('[data-sf-search-clear]');
    const sortSelect = document.querySelector('[data-sf-sort]');
    const dispatchForm = document.getElementById('dispatch-form');
    const dispatchInput = document.getElementById('dispatch-email');
    const dispatchStatus = document.getElementById('dispatch-status');
    let activeFilter = 'all';
    let searchQuery = '';
    let sortBy = 'featured';

    function renderGrid(filterGroup = activeFilter) {
      if (!gridEl) return;
      activeFilter = filterGroup || 'all';
      const items = queryCollectionItems(CATALOG_DATA.items, {
        filterGroup: activeFilter,
        searchQuery,
        sortBy,
      });

      filterButtons.forEach((btn) => {
        const isOn = btn.dataset.sfFilter === activeFilter;
        btn.classList.toggle('is-active', isOn);
        btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      });

      if (searchClearBtn) {
        searchClearBtn.hidden = searchQuery.trim().length === 0;
      }

      if (countEl) {
        countEl.textContent = `${items.length} ${items.length === 1 ? 'piece' : 'pieces'}`;
      }

      gridEl.textContent = '';

      if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'sf-empty';
        const msg = document.createElement('p');
        msg.textContent = searchQuery.trim()
          ? `No archive pieces match "${searchQuery.trim()}".`
          : 'No pieces match the selected filters.';
        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'sf-reset-btn';
        resetBtn.textContent = 'Reset filters';
        resetBtn.addEventListener('click', () => {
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
        const card = document.createElement('article');
        card.className = 'sf-card';
        card.dataset.sfItemId = item.id;

        const media = document.createElement('div');
        media.className = 'sf-card-media';
        const img = document.createElement('img');
        img.src = item.image;
        img.alt = item.name;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.referrerPolicy = 'no-referrer';
        img.addEventListener('error', () => {
          media.classList.add('is-img-fallback');
          const fallbackLabel = document.createElement('span');
          fallbackLabel.className = 'sf-img-fallback-label';
          fallbackLabel.textContent = item.name;
          media.appendChild(fallbackLabel);
        }, { once: true });
        media.appendChild(img);
        card.appendChild(media);

        const body = document.createElement('div');
        body.className = 'sf-card-body';

        const kicker = document.createElement('span');
        kicker.className = 'sf-card-kicker';
        kicker.textContent = ORDER_LABELS[item.orderRank] || 'Archive Piece';
        body.appendChild(kicker);

        const top = document.createElement('div');
        top.className = 'sf-card-top';
        const title = document.createElement('h3');
        title.className = 'sf-card-title';
        title.textContent = item.name;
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

        const controls = document.createElement('div');
        controls.className = 'sf-card-controls';

        const sizeSelect = document.createElement('select');
        sizeSelect.className = 'sf-size-select';
        sizeSelect.setAttribute('aria-label', `Select ${item.optionLabel || 'Size'} for ${item.name}`);
        for (const v of item.variants) {
          if (!v.a) continue;
          const opt = document.createElement('option');
          opt.value = String(v.id);
          opt.textContent = `${item.optionLabel ? `${item.optionLabel} ` : ''}${v.o.join(' / ')}`;
          sizeSelect.appendChild(opt);
        }
        controls.appendChild(sizeSelect);

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'sf-add-btn';
        addBtn.textContent = 'Add to bag';
        let addedTimer = 0;
        addBtn.addEventListener('click', () => {
          const variantId = Number(sizeSelect.value);
          if (!Number.isSafeInteger(variantId)) return;
          StylingBag.add([{ id: variantId, quantity: 1 }]);
          addBtn.textContent = 'Added ✓';
          addBtn.classList.add('is-added');
          if (addedTimer) clearTimeout(addedTimer);
          addedTimer = window.setTimeout(() => {
            addBtn.textContent = 'Add to bag';
            addBtn.classList.remove('is-added');
            addedTimer = 0;
          }, 1600);
        });
        controls.appendChild(addBtn);

        const guideBtn = document.createElement('button');
        guideBtn.type = 'button';
        guideBtn.className = 'sf-guide-btn';
        guideBtn.dataset.sfSizeGuide = item.sizeGuide || 'apparel';
        guideBtn.textContent = 'Size Guide';
        guideBtn.addEventListener('click', () => {
          SizeGuideModal.open(item.sizeGuide || 'apparel', guideBtn);
        });
        controls.appendChild(guideBtn);

        body.appendChild(controls);
        card.appendChild(body);
        gridEl.appendChild(card);
      }
    }

    function init() {
      if (gridEl) {
        renderGrid('all');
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

      document.querySelectorAll('[data-sf-filter-jump]').forEach((trigger) => {
        trigger.addEventListener('click', (e) => {
          e.preventDefault();
          const targetFilter = trigger.dataset.sfFilterJump || 'all';
          searchQuery = '';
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

    return { init, renderGrid };
  })();

  StorefrontCatalog.init();
})();
