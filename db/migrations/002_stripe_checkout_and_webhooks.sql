-- Phase 2: Stripe Checkout Idempotency, Pending Payment Statuses & Webhook Event Ledger

ALTER TABLE orders
  DROP CONSTRAINT IF EXISTS orders_payment_status_check;

ALTER TABLE orders
  ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('pending', 'pending_payment', 'authorized', 'paid', 'failed', 'refunded'));

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS stripe_charge_id TEXT,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS bundle_look_slug TEXT,
  ADD COLUMN IF NOT EXISTS stock_committed BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS stock_released BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE orders
  ALTER COLUMN customer_name SET DEFAULT '',
  ALTER COLUMN customer_email SET DEFAULT '',
  ALTER COLUMN shipping_address SET DEFAULT '',
  ALTER COLUMN shipping_city SET DEFAULT '',
  ALTER COLUMN shipping_postal SET DEFAULT '';

CREATE TABLE IF NOT EXISTS webhook_events (
  id BIGSERIAL PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_stripe_pi ON orders (stripe_payment_intent_id);
CREATE INDEX IF NOT EXISTS idx_orders_stripe_charge ON orders (stripe_charge_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON webhook_events (event_type, processed_at DESC);
