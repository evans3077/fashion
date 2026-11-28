export function normalizeLookParam(rawLook) {
  if (!rawLook) return null;
  const num = Number.parseInt(String(rawLook).replace(/^0+/, '') || '0', 10);
  if (!Number.isFinite(num) || num < 1 || num > 6) return null;
  return num - 1;
}

export function formatLookParam(index) {
  const safe = Math.max(0, Math.min(5, Number(index) || 0));
  return String(safe + 1).padStart(2, '0');
}

export function parseRoute(pathname = '/', search = '') {
  const rawPath = String(pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));

  const qGender = params.get('gender');
  const gender = qGender === 'men' || qGender === 'women' || qGender === 'all' ? qGender : null;
  const lookIdx = normalizeLookParam(params.get('look'));
  const grade = params.get('grade') || null;
  const filter = params.get('filter') || 'all';
  const sort = params.get('sort') || 'featured';
  const q = params.get('q') || '';
  const color = params.get('color') || '';

  if (rawPath === '/' || rawPath === '/index.html') {
    return {
      view: 'home',
      path: '/',
      gender: gender === 'men' || gender === 'women' ? gender : null,
      lookIdx,
      grade,
      filter,
      sort,
      q,
    };
  }

  const colMatch = rawPath.match(/^\/collections\/(all|women|men)$/i);
  if (colMatch) {
    return {
      view: 'collection',
      path: rawPath.toLowerCase(),
      gender: colMatch[1].toLowerCase(),
      filter,
      sort,
      q,
    };
  }

  const prodMatch = rawPath.match(/^\/products\/([^/]+)$/i);
  if (prodMatch) {
    return {
      view: 'product',
      path: rawPath,
      productId: decodeURIComponent(prodMatch[1]),
      color,
    };
  }

  const lookMatch = rawPath.match(/^\/looks\/([^/]+)$/i);
  if (lookMatch) {
    return {
      view: 'look',
      path: rawPath.toLowerCase(),
      slug: decodeURIComponent(lookMatch[1]).toLowerCase(),
      grade,
    };
  }

  if (rawPath === '/fitting-room') {
    return {
      view: 'fitting-room',
      path: '/fitting-room',
      gender: gender === 'men' || gender === 'women' ? gender : null,
      lookIdx,
      productId: params.get('product') || null,
      grade,
    };
  }

  if (rawPath === '/search') {
    return {
      view: 'search',
      path: '/search',
      q,
      gender: gender || 'all',
    };
  }

  const pageMatch = rawPath.match(/^\/pages\/(about|shipping|contact)$/i);
  if (pageMatch) {
    return {
      view: 'page',
      path: `/pages/${pageMatch[1].toLowerCase()}`,
      pageId: pageMatch[1].toLowerCase(),
    };
  }

  return {
    view: 'home',
    path: '/',
    gender: gender === 'men' || gender === 'women' ? gender : null,
    lookIdx,
    grade,
    filter,
    sort,
    q,
  };
}

export function buildPath(state = {}) {
  const view = state.view || 'home';
  const params = new URLSearchParams();

  if (view === 'product' && state.productId) {
    if (state.color) params.set('color', state.color);
    const qs = params.toString();
    return `/products/${encodeURIComponent(state.productId)}${qs ? `?${qs}` : ''}`;
  }

  if (view === 'look' && state.slug) {
    if (state.grade && state.grade !== 'studio') params.set('grade', state.grade);
    const qs = params.toString();
    return `/looks/${encodeURIComponent(state.slug)}${qs ? `?${qs}` : ''}`;
  }

  if (view === 'collection') {
    const g = state.gender === 'men' || state.gender === 'women' ? state.gender : 'all';
    if (state.filter && state.filter !== 'all') params.set('filter', state.filter);
    if (state.sort && state.sort !== 'featured') params.set('sort', state.sort);
    if (state.q && String(state.q).trim()) params.set('q', String(state.q).trim());
    const qs = params.toString();
    return `/collections/${g}${qs ? `?${qs}` : ''}`;
  }

  if (view === 'fitting-room') {
    if (state.gender === 'men' || state.gender === 'women') params.set('gender', state.gender);
    if (Number.isInteger(state.lookIdx) && state.lookIdx >= 0 && state.lookIdx <= 5) {
      params.set('look', formatLookParam(state.lookIdx));
    }
    if (state.productId) params.set('product', state.productId);
    if (state.grade && state.grade !== 'studio') params.set('grade', state.grade);
    const qs = params.toString();
    return `/fitting-room${qs ? `?${qs}` : ''}`;
  }

  if (view === 'search') {
    if (state.q && String(state.q).trim()) params.set('q', String(state.q).trim());
    if (state.gender && state.gender !== 'all') params.set('gender', state.gender);
    const qs = params.toString();
    return `/search${qs ? `?${qs}` : ''}`;
  }

  if (view === 'page' && state.pageId) {
    return `/pages/${encodeURIComponent(state.pageId)}`;
  }

  // Home view with optional look/gender/grade query state
  if (state.gender === 'men' || state.gender === 'women') {
    params.set('gender', state.gender);
  }
  if (Number.isInteger(state.lookIdx) && state.lookIdx >= 0 && state.lookIdx <= 5) {
    params.set('look', formatLookParam(state.lookIdx));
  }
  if (state.grade && state.grade !== 'studio') {
    params.set('grade', state.grade);
  }
  if (state.filter && state.filter !== 'all') {
    params.set('filter', state.filter);
  }
  const qs = params.toString();
  return `/${qs ? `?${qs}` : ''}`;
}

export function createRouter({ onNavigate } = {}) {
  let current = parseRoute(window.location.pathname, window.location.search);

  function dispatch(meta = {}) {
    current = parseRoute(window.location.pathname, window.location.search);
    if (typeof onNavigate === 'function') {
      onNavigate(current, meta);
    }
  }

  function navigate(targetUrl, { replace = false, scroll = true } = {}) {
    const url = new URL(targetUrl, window.location.origin);
    const full = `${url.pathname}${url.search}${url.hash}`;
    const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (full !== currentFull) {
      if (replace) {
        window.history.replaceState({}, '', full);
      } else {
        window.history.pushState({}, '', full);
      }
    }
    dispatch({ replace, scroll, source: 'navigate' });
  }

  function updateQuery(state, { replace = true } = {}) {
    const nextUrl = buildPath(state);
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (nextUrl === currentFull) return;
    if (replace) {
      window.history.replaceState({}, '', nextUrl);
    } else {
      window.history.pushState({}, '', nextUrl);
    }
    current = parseRoute(window.location.pathname, window.location.search);
  }

  function start() {
    window.addEventListener('popstate', () => {
      dispatch({ replace: true, scroll: false, source: 'popstate' });
    });
    dispatch({ replace: true, scroll: false, source: 'init' });
  }

  function getCurrent() {
    return current;
  }

  return { start, navigate, updateQuery, getCurrent };
}
