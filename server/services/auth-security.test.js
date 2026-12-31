import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { createApiRouter } from '../routes/api.js';
import { hashPassword, verifyPassword } from './auth.js';
import { createDemoAccountStore } from './demo-store.js';

function createCookieJarFetch(baseUrl) {
  const cookies = new Map();

  function updateCookies(res) {
    const rawList = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of rawList) {
      const firstPart = raw.split(';')[0];
      const eqIdx = firstPart.indexOf('=');
      if (eqIdx <= 0) continue;
      const name = firstPart.slice(0, eqIdx).trim();
      const value = firstPart.slice(eqIdx + 1).trim();
      if (!value || /max-age=0/i.test(raw)) {
        cookies.delete(name);
      } else {
        cookies.set(name, value);
      }
    }
    return rawList;
  }

  return {
    cookies,
    async request(path, { method = 'GET', headers = {}, body = undefined, skipCookies = false } = {}) {
      const reqHeaders = new Headers(headers);
      if (!skipCookies && cookies.size > 0) {
        const cookieStr = Array.from(cookies.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; ');
        reqHeaders.set('Cookie', cookieStr);
      }
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: reqHeaders,
        body: body !== undefined && typeof body !== 'string' ? JSON.stringify(body) : body,
      });
      const setCookieHeaders = updateCookies(res);
      const data = await res.json().catch(() => ({}));
      return { res, status: res.status, data, setCookieHeaders };
    },
  };
}

test('scrypt password hashing verifies valid passwords, uses random salts, and rejects weak or wrong inputs', async () => {
  const h1 = await hashPassword('AtelierSecret#2026');
  const h2 = await hashPassword('AtelierSecret#2026');
  assert.ok(h1.startsWith('scrypt$'));
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword('AtelierSecret#2026', h1), true);
  assert.equal(await verifyPassword('wrong-password', h1), false);

  await assert.rejects(() => hashPassword('short'), /between 8 and 128/);
});

test('Phase 3 auth, HTTP-only cookies, guest cache merge, strict ownership, CSRF, security headers, rate limit, admin & audit logs work end-to-end', async () => {
  const demoStore = createDemoAccountStore();
  const env = {
    DEMO_MODE: 'true',
    SESSION_SECRET: 'test-session-secret-key-for-maison-atelier-1234',
    ADMIN_BOOTSTRAP_SECRET: 'atelier-admin-claim-secret',
  };

  const app = express();
  app.set('trust proxy', 1);
  app.use(
    '/api',
    createApiRouter({
      getPoolFn: () => null,
      env,
      demoStore,
      rateLimits: {
        authWindowMs: 60_000,
        authMax: 12,
        checkoutWindowMs: 60_000,
        checkoutMax: 20,
      },
    })
  );

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const clientA = createCookieJarFetch(baseUrl);
    const clientB = createCookieJarFetch(baseUrl);

    // 1. Verify security headers and initial CSRF endpoint
    const meAnon = await clientA.request('/auth/me');
    assert.equal(meAnon.status, 200);
    assert.equal(meAnon.data.authenticated, false);
    assert.ok(meAnon.data.csrfToken);
    assert.ok(meAnon.res.headers.get('content-security-policy').includes("default-src 'self'"));
    assert.equal(meAnon.res.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(meAnon.res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(meAnon.res.headers.get('x-content-type-options'), 'nosniff');

    // 2. Register User A (even if client tampers role: 'admin', server must force 'customer')
    //    Also passes guest localStorage items to merge on registration
    const regA = await clientA.request('/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': meAnon.data.csrfToken,
        'X-Forwarded-Proto': 'https',
      },
      body: {
        fullName: 'Claire Laurent',
        email: 'claire@studio.test',
        password: 'AtelierPassword#1',
        role: 'admin',
        wishlistProductIds: ['w-espresso-loafers', 'invalid-id-ignored'],
        savedLookSlugs: ['tailored-atelier'],
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.user.role, 'customer');
    assert.equal(regA.data.user.email, 'claire@studio.test');
    assert.deepEqual(regA.data.accountState.wishlistProductIds, ['w-espresso-loafers']);
    assert.deepEqual(regA.data.accountState.savedLookSlugs, ['tailored-atelier']);

    // Verify Set-Cookie includes HttpOnly, Secure (behind HTTPS proxy), and SameSite=Lax
    const sessionSetCookie = regA.setCookieHeaders.find((c) => c.startsWith('atelier_session='));
    assert.ok(sessionSetCookie);
    assert.match(sessionSetCookie, /HttpOnly/i);
    assert.match(sessionSetCookie, /Secure/i);
    assert.match(sessionSetCookie, /SameSite=Lax/i);

    const csrfTokenA = regA.data.csrfToken;

    // 3. CSRF protection blocks state-changing requests missing X-CSRF-Token or sent cross-origin
    const missingCsrfRes = await clientA.request('/account/wishlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { productId: 'w-cream-trousers' },
    });
    assert.equal(missingCsrfRes.status, 403);
    assert.equal(missingCsrfRes.data.code, 'CSRF_TOKEN_MISSING');

    const badOriginRes = await clientA.request('/account/wishlist', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfTokenA,
        Origin: 'https://evil-attacker.example',
      },
      body: { productId: 'w-cream-trousers' },
    });
    assert.equal(badOriginRes.status, 403);
    assert.equal(badOriginRes.data.code, 'CSRF_ORIGIN_MISMATCH');

    // Valid CSRF token succeeds and persists server-side wishlist
    const addWishRes = await clientA.request('/account/wishlist', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfTokenA,
      },
      body: { productId: 'w-cream-trousers' },
    });
    assert.equal(addWishRes.status, 201);
    assert.ok(addWishRes.data.productIds.includes('w-cream-trousers'));
    assert.ok(addWishRes.data.productIds.includes('w-espresso-loafers'));

    // 4. User A places an order while authenticated -> attached to User A's account
    const variantId = 57015167025457;
    const orderARes = await clientA.request('/checkout/create-intent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfTokenA,
      },
      body: {
        items: [{ variantId, quantity: 1 }],
        customer: {
          name: 'Claire Laurent',
          email: 'claire@studio.test',
          address: '142 Mercer St',
          city: 'New York',
          postal: '10012',
          country: 'US',
        },
      },
    });
    assert.equal(orderARes.status, 201);
    const orderANumber = orderARes.data.orderNumber;

    const myOrdersA = await clientA.request('/account/orders');
    assert.equal(myOrdersA.status, 200);
    assert.equal(myOrdersA.data.orders.length, 1);
    assert.equal(myOrdersA.data.orders[0].orderNumber, orderANumber);

    // 5. Register User B -> strict ownership prevents User B from reading User A's orders, wishlist, or saved looks
    const meAnonB = await clientB.request('/auth/csrf');
    const regB = await clientB.request('/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': meAnonB.data.csrfToken,
      },
      body: {
        fullName: 'Julian Vance',
        email: 'julian@studio.test',
        password: 'AnotherPassword#2',
      },
    });
    assert.equal(regB.status, 201);
    const csrfTokenB = regB.data.csrfToken;

    const ordersB = await clientB.request('/account/orders');
    assert.equal(ordersB.status, 200);
    assert.equal(ordersB.data.orders.length, 0);

    const crossUserOrder = await clientB.request(`/account/orders/${encodeURIComponent(orderANumber)}`);
    assert.equal(crossUserOrder.status, 403);
    assert.equal(crossUserOrder.data.code, 'FORBIDDEN');

    const wishB = await clientB.request('/account/wishlist');
    assert.equal(wishB.status, 200);
    assert.deepEqual(wishB.data.productIds, []);

    // Customer B cannot access admin endpoints
    const forbiddenAdmin = await clientB.request('/admin/orders');
    assert.equal(forbiddenAdmin.status, 403);
    assert.equal(forbiddenAdmin.data.code, 'FORBIDDEN');

    // 6. Elevate User B using ADMIN_BOOTSTRAP_SECRET -> can inspect orders, update fulfillment, refund, and view audit_logs
    const badBootstrap = await clientB.request('/auth/bootstrap-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfTokenB },
      body: { secret: 'wrong-secret' },
    });
    assert.equal(badBootstrap.status, 403);

    const okBootstrap = await clientB.request('/auth/bootstrap-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfTokenB },
      body: { secret: env.ADMIN_BOOTSTRAP_SECRET },
    });
    assert.equal(okBootstrap.status, 200);
    assert.equal(okBootstrap.data.user.role, 'admin');

    const statusUpd = await clientB.request(`/admin/orders/${encodeURIComponent(orderANumber)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfTokenB },
      body: { fulfillmentStatus: 'packed' },
    });
    assert.equal(statusUpd.status, 200);
    assert.equal(statusUpd.data.order.fulfillmentStatus, 'packed');

    const refundRes = await clientB.request(`/admin/orders/${encodeURIComponent(orderANumber)}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfTokenB },
      body: { reason: 'Client requested return' },
    });
    assert.equal(refundRes.status, 200);
    assert.equal(refundRes.data.order.paymentStatus, 'refunded');

    const auditRes = await clientB.request('/admin/audit-logs?limit=20');
    assert.equal(auditRes.status, 200);
    const actions = auditRes.data.logs.map((l) => l.action);
    assert.ok(actions.includes('admin.order.refunded'));
    assert.ok(actions.includes('admin.order.fulfillment_updated'));
    assert.ok(actions.includes('user.admin_bootstrapped'));
    assert.ok(actions.includes('user.registered'));

    // 7. Logout revokes session & clears cookie
    const logoutA = await clientA.request('/auth/logout', {
      method: 'POST',
      headers: { 'X-CSRF-Token': csrfTokenA },
    });
    assert.equal(logoutA.status, 200);
    const afterLogoutMe = await clientA.request('/auth/me');
    assert.equal(afterLogoutMe.data.authenticated, false);
    const afterLogoutOrders = await clientA.request('/account/orders');
    assert.equal(afterLogoutOrders.status, 401);

    // 8. Rate limiting rejects excessive login attempts with 429
    let hitRateLimit = false;
    for (let i = 0; i < 15; i++) {
      const rlCsrf = await clientA.request('/auth/csrf');
      const attempt = await clientA.request('/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': rlCsrf.data.csrfToken,
        },
        body: { email: 'claire@studio.test', password: 'wrong-password-123' },
      });
      if (attempt.status === 429) {
        hitRateLimit = true;
        assert.equal(attempt.data.code, 'RATE_LIMIT_EXCEEDED');
        assert.ok(attempt.res.headers.get('retry-after'));
        break;
      }
    }
    assert.equal(hitRateLimit, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
