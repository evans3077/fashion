import express from 'express';
import {
  applySecurityHeaders,
  createCsrfMiddleware,
  createCsrfToken,
  createRateLimiter,
  issueCsrfCookie,
  parseCookies,
  CSRF_COOKIE_NAME,
  resolveSessionSecret,
  verifyCsrfTokenSignature,
} from '../middleware/security.js';
import {
  addSavedLook,
  addWishlistItem,
  adminListOrders,
  adminRefundOrder,
  adminUpdateOrderStatus,
  getSavedLooks,
  getUserOrderByNumber,
  getWishlist,
  listUserOrders,
  mergeGuestAccountState,
  removeSavedLook,
  removeWishlistItem,
} from '../services/account.js';
import { listAuditLogs } from '../services/audit.js';
import {
  bootstrapAdminUser,
  clearAuthCookies,
  createAuthMiddleware,
  loginUser,
  registerUser,
  requireAdmin,
  requireAuth,
  revokeSession,
  setAuthCookies,
} from '../services/auth.js';
import {
  CommerceError,
  getStoreConfig,
  listLooks,
  listProducts,
  reserveOrder,
} from '../services/commerce.js';
import { createCheckoutIntent, handleStripeWebhook } from '../services/payments.js';

export function createApiRouter({
  getPoolFn,
  stripeClient = null,
  env = process.env,
  demoStore = null,
  rateLimits = {},
} = {}) {
  const router = express.Router();
  const resolvePool = () => (typeof getPoolFn === 'function' ? getPoolFn() : null);

  router.use(applySecurityHeaders(env));

  // Raw body parser MUST run before JSON body parsing for Stripe webhook signature verification
  router.post(
    '/webhooks/stripe',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req, res, next) => {
      try {
        const result = await handleStripeWebhook({
          pool: resolvePool(),
          stripeClient,
          env,
          rawBody: Buffer.isBuffer(req.body) ? req.body : req.rawBody,
          signature: req.get('stripe-signature'),
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.use(express.json({ limit: '64kb' }));
  router.use(createAuthMiddleware({ resolvePool, env, demoStore }));
  router.use(createCsrfMiddleware({ env }));

  const authRateLimiter = createRateLimiter({
    windowMs: rateLimits.authWindowMs ?? 15 * 60 * 1000,
    max: rateLimits.authMax ?? 25,
    keyPrefix: 'auth',
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
  });

  const checkoutRateLimiter = createRateLimiter({
    windowMs: rateLimits.checkoutWindowMs ?? 15 * 60 * 1000,
    max: rateLimits.checkoutMax ?? 40,
    keyPrefix: 'checkout',
    message: 'Too many checkout requests. Please wait before retrying.',
  });

  function ensureAnonOrSessionCsrf(req, res) {
    if (req.authSession?.csrfToken) {
      return issueCsrfCookie(req, res, {
        env,
        binding: String(req.user?.id || 'anon'),
        token: req.authSession.csrfToken,
      });
    }
    const cookies = parseCookies(req.headers.cookie);
    const existing = cookies[CSRF_COOKIE_NAME];
    const secret = resolveSessionSecret(env);
    if (existing && verifyCsrfTokenSignature(existing, 'anon', secret)) {
      return existing;
    }
    return issueCsrfCookie(req, res, { env, binding: 'anon' });
  }

  // ---- Authentication & Session Routes ----
  router.get('/auth/csrf', (req, res) => {
    const token = req.authSession?.csrfToken
      ? issueCsrfCookie(req, res, {
          env,
          binding: String(req.user?.id || 'anon'),
          token: req.authSession.csrfToken,
        })
      : ensureAnonOrSessionCsrf(req, res);
    res.json({ csrfToken: token });
  });

  router.get('/auth/me', async (req, res, next) => {
    try {
      const csrfToken = req.authSession?.csrfToken
        ? issueCsrfCookie(req, res, {
            env,
            binding: String(req.user?.id || 'anon'),
            token: req.authSession.csrfToken,
          })
        : ensureAnonOrSessionCsrf(req, res);

      if (!req.user) {
        res.json({
          authenticated: false,
          user: null,
          csrfToken,
          wishlistProductIds: [],
          savedLookSlugs: [],
        });
        return;
      }

      const pool = resolvePool();
      const [wishlist, savedLooks] = await Promise.all([
        getWishlist(pool, req.user.id, { demoStore, env }),
        getSavedLooks(pool, req.user.id, { demoStore, env }),
      ]);

      res.json({
        authenticated: true,
        user: req.user,
        csrfToken,
        wishlistProductIds: wishlist.productIds,
        savedLookSlugs: savedLooks.lookSlugs,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/register', authRateLimiter, async (req, res, next) => {
    try {
      const pool = resolvePool();
      const { user, session } = await registerUser({
        pool,
        payload: req.body,
        req,
        env,
        demoStore,
      });

      const accountState = await mergeGuestAccountState(pool, user, req.body, {
        demoStore,
        env,
      });

      setAuthCookies(req, res, session, { env });
      res.status(201).json({
        authenticated: true,
        user,
        csrfToken: session.csrfToken,
        accountState,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/login', authRateLimiter, async (req, res, next) => {
    try {
      const pool = resolvePool();
      const { user, session } = await loginUser({
        pool,
        payload: req.body,
        req,
        env,
        demoStore,
      });

      const accountState = await mergeGuestAccountState(pool, user, req.body, {
        demoStore,
        env,
      });

      setAuthCookies(req, res, session, { env });
      res.json({
        authenticated: true,
        user,
        csrfToken: session.csrfToken,
        accountState,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/logout', async (req, res, next) => {
    try {
      await revokeSession({
        pool: resolvePool(),
        rawToken: req.rawSessionToken,
        req,
        user: req.user,
        env,
        demoStore,
      });
      clearAuthCookies(req, res, { env });
      const nextCsrf = createCsrfToken('anon', resolveSessionSecret(env));
      issueCsrfCookie(req, res, { env, binding: 'anon', token: nextCsrf });
      res.json({ ok: true, authenticated: false, csrfToken: nextCsrf });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/bootstrap-admin', authRateLimiter, requireAuth, async (req, res, next) => {
    try {
      const updatedUser = await bootstrapAdminUser({
        pool: resolvePool(),
        userId: req.user.id,
        secret: req.body?.secret || '',
        req,
        env,
        demoStore,
      });
      res.json({ user: updatedUser });
    } catch (err) {
      next(err);
    }
  });

  // ---- Customer Account Routes (Strict User Ownership) ----
  router.post('/account/merge', requireAuth, async (req, res, next) => {
    try {
      const accountState = await mergeGuestAccountState(resolvePool(), req.user, req.body, {
        demoStore,
        env,
      });
      res.json(accountState);
    } catch (err) {
      next(err);
    }
  });

  router.get('/account/wishlist', requireAuth, async (req, res, next) => {
    try {
      const result = await getWishlist(resolvePool(), req.user.id, { demoStore, env });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/account/wishlist', requireAuth, async (req, res, next) => {
    try {
      const result = await addWishlistItem(resolvePool(), req.user.id, req.body?.productId, {
        demoStore,
        env,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/account/wishlist/:productId', requireAuth, async (req, res, next) => {
    try {
      const result = await removeWishlistItem(resolvePool(), req.user.id, req.params.productId, {
        demoStore,
        env,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/account/saved-looks', requireAuth, async (req, res, next) => {
    try {
      const result = await getSavedLooks(resolvePool(), req.user.id, { demoStore, env });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/account/saved-looks', requireAuth, async (req, res, next) => {
    try {
      const result = await addSavedLook(resolvePool(), req.user.id, req.body?.lookSlug, {
        demoStore,
        env,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/account/saved-looks/:slug', requireAuth, async (req, res, next) => {
    try {
      const result = await removeSavedLook(resolvePool(), req.user.id, req.params.slug, {
        demoStore,
        env,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/account/orders', requireAuth, async (req, res, next) => {
    try {
      const orders = await listUserOrders(resolvePool(), req.user.id, { demoStore, env });
      res.json({ orders });
    } catch (err) {
      next(err);
    }
  });

  router.get('/account/orders/:orderNumber', requireAuth, async (req, res, next) => {
    try {
      const order = await getUserOrderByNumber(
        resolvePool(),
        req.user.id,
        req.params.orderNumber,
        {
          isAdmin: req.user.role === 'admin',
          demoStore,
          env,
        }
      );
      res.json({ order });
    } catch (err) {
      next(err);
    }
  });

  // ---- Admin & Audit Log Routes ----
  router.get('/admin/orders', requireAdmin, async (req, res, next) => {
    try {
      const orders = await adminListOrders(resolvePool(), {
        limit: req.query.limit,
        demoStore,
        env,
      });
      res.json({ orders });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/admin/orders/:orderNumber/status', requireAdmin, async (req, res, next) => {
    try {
      const order = await adminUpdateOrderStatus({
        pool: resolvePool(),
        actor: req.user,
        orderNumber: req.params.orderNumber,
        fulfillmentStatus: req.body?.fulfillmentStatus,
        note: req.body?.note || '',
        req,
        demoStore,
        env,
      });
      res.json({ order });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/orders/:orderNumber/refund', requireAdmin, async (req, res, next) => {
    try {
      const order = await adminRefundOrder({
        pool: resolvePool(),
        actor: req.user,
        orderNumber: req.params.orderNumber,
        reason: req.body?.reason || '',
        req,
        demoStore,
        env,
      });
      res.json({ order });
    } catch (err) {
      next(err);
    }
  });

  router.get('/admin/audit-logs', requireAdmin, async (req, res, next) => {
    try {
      const logs = await listAuditLogs(
        resolvePool(),
        {
          limit: req.query.limit,
          action: req.query.action,
          entityType: req.query.entityType,
        },
        { demoStore, env }
      );
      res.json({ logs });
    } catch (err) {
      next(err);
    }
  });

  // ---- Public Catalog & Checkout Routes ----
  router.get('/store-config', async (_req, res, next) => {
    try {
      const config = await getStoreConfig(resolvePool(), env);
      res.json(config);
    } catch (err) {
      next(err);
    }
  });

  router.get('/products', async (req, res, next) => {
    try {
      const result = await listProducts(resolvePool(), req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/looks', async (req, res, next) => {
    try {
      const result = await listLooks(resolvePool(), req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/orders/reserve', checkoutRateLimiter, async (req, res, next) => {
    try {
      const reservation = await reserveOrder(resolvePool(), req.body, {
        userId: req.user?.id || null,
      });
      res.status(201).json(reservation);
    } catch (err) {
      next(err);
    }
  });

  router.post('/checkout/create-intent', checkoutRateLimiter, async (req, res, next) => {
    try {
      const intent = await createCheckoutIntent({
        pool: resolvePool(),
        stripeClient,
        env,
        payload: req.body,
        headerIdempotencyKey: req.get('idempotency-key'),
        userId: req.user?.id || null,
        demoStore,
      });
      res.status(201).json(intent);
    } catch (err) {
      next(err);
    }
  });

  router.use((_req, res) => {
    res.status(404).json({ error: 'Not Found', code: 'NOT_FOUND' });
  });

  router.use((err, _req, res, _next) => {
    if (err instanceof CommerceError) {
      const payload = {
        error: err.message,
        code: err.code,
      };
      if (err.details) {
        payload.details = err.details;
      }
      res.status(err.status).json(payload);
      return;
    }

    if (err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request body.', code: 'INVALID_JSON' });
      return;
    }

    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error.', code: 'INTERNAL_ERROR' });
  });

  return router;
}
