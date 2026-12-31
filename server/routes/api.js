import express from 'express';
import {
  CommerceError,
  getStoreConfig,
  listLooks,
  listProducts,
  reserveOrder,
} from '../services/commerce.js';
import { createCheckoutIntent, handleStripeWebhook } from '../services/payments.js';

export function createApiRouter({ getPoolFn, stripeClient = null, env = process.env } = {}) {
  const router = express.Router();
  const resolvePool = () => (typeof getPoolFn === 'function' ? getPoolFn() : null);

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

  router.post('/orders/reserve', async (req, res, next) => {
    try {
      const reservation = await reserveOrder(resolvePool(), req.body);
      res.status(201).json(reservation);
    } catch (err) {
      next(err);
    }
  });

  router.post('/checkout/create-intent', async (req, res, next) => {
    try {
      const intent = await createCheckoutIntent({
        pool: resolvePool(),
        stripeClient,
        env,
        payload: req.body,
        headerIdempotencyKey: req.get('idempotency-key'),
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
