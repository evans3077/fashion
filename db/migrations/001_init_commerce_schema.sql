-- Phase 1: Maison Atelier White-Label Commerce Foundation Schema
-- Compatible with PostgreSQL 14+ and Supabase Postgres

CREATE TABLE IF NOT EXISTS schema_migrations (
  id SERIAL PRIMARY KEY,
  filename TEXT NOT NULL UNIQUE,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'Maison Atelier',
  announcement_bar JSONB NOT NULL DEFAULT '[]'::jsonb,
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  -- Stored in minor currency units (e.g., 25000 = $250.00)
  free_shipping_threshold INTEGER NOT NULL DEFAULT 25000 CHECK (free_shipping_threshold >= 0),
  shipping_fee_cents INTEGER NOT NULL DEFAULT 1800 CHECK (shipping_fee_cents >= 0),
  full_look_discount_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.1000 CHECK (full_look_discount_rate >= 0 AND full_look_discount_rate < 1),
  tax_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.0000 CHECK (tax_rate >= 0 AND tax_rate < 1),
  active_theme_preset TEXT NOT NULL DEFAULT 'quiet-luxury',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'Atelier',
  type TEXT NOT NULL DEFAULT '',
  edition TEXT NOT NULL CHECK (edition IN ('women', 'men', 'unisex')),
  category TEXT NOT NULL,
  filter_group TEXT NOT NULL,
  layer_order INTEGER NOT NULL DEFAULT 1,
  size_guide TEXT NOT NULL DEFAULT 'apparel',
  option_label TEXT NOT NULL DEFAULT 'Size',
  base_price_cents INTEGER NOT NULL CHECK (base_price_cents >= 0),
  image_url TEXT NOT NULL,
  hover_image_url TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  fabric TEXT NOT NULL DEFAULT '',
  fit_note TEXT NOT NULL DEFAULT '',
  care TEXT NOT NULL DEFAULT '',
  swatches JSONB NOT NULL DEFAULT '[]'::jsonb,
  sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  url TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE SEQUENCE IF NOT EXISTS product_variants_id_seq START WITH 60000000000000 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS product_variants (
  id BIGINT PRIMARY KEY DEFAULT nextval('product_variants_id_seq'),
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  size TEXT NOT NULL,
  colorway TEXT NOT NULL DEFAULT 'Default',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
  reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0 AND reserved_qty <= stock_qty),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  image_url TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  layer_order INTEGER NOT NULL DEFAULT 1,
  edition TEXT NOT NULL CHECK (edition IN ('women', 'men', 'unisex')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS looks (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  edition TEXT NOT NULL CHECK (edition IN ('women', 'men', 'unisex')),
  look_type TEXT NOT NULL DEFAULT 'runway' CHECK (look_type IN ('runway', 'lookbook')),
  eyebrow TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  thumb_image_url TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS look_pins (
  id SERIAL PRIMARY KEY,
  look_id INTEGER NOT NULL REFERENCES looks(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  pin_number INTEGER NOT NULL CHECK (pin_number >= 1),
  x_percent NUMERIC(5, 2) NOT NULL CHECK (x_percent >= 0 AND x_percent <= 100),
  y_percent NUMERIC(5, 2) NOT NULL CHECK (y_percent >= 0 AND y_percent <= 100),
  sort_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (look_id, pin_number)
);

CREATE SEQUENCE IF NOT EXISTS orders_number_seq START WITH 1001 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'authorized', 'paid', 'failed', 'refunded')),
  fulfillment_status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (fulfillment_status IN ('unfulfilled', 'reserved', 'packed', 'shipped', 'delivered', 'cancelled')),
  currency VARCHAR(3) NOT NULL DEFAULT 'USD',
  subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  shipping_cents INTEGER NOT NULL DEFAULT 0 CHECK (shipping_cents >= 0),
  tax_cents INTEGER NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  shipping_city TEXT NOT NULL,
  shipping_postal TEXT NOT NULL,
  shipping_country TEXT NOT NULL DEFAULT 'US',
  matched_looks JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  variant_id BIGINT NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  size TEXT NOT NULL,
  colorway TEXT NOT NULL DEFAULT 'Default',
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
  line_total_cents INTEGER NOT NULL CHECK (line_total_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_edition_category ON products (edition, category, filter_group);
CREATE INDEX IF NOT EXISTS idx_products_layer_order ON products (layer_order, base_price_cents);
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants (product_id);
CREATE INDEX IF NOT EXISTS idx_looks_edition_sort ON looks (edition, look_type, sort_order);
CREATE INDEX IF NOT EXISTS idx_look_pins_look_sort ON look_pins (look_id, sort_order, pin_number);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders (customer_email);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_variant_id ON order_items (variant_id);
