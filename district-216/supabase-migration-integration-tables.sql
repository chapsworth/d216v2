-- District 216 — Integration Tables Migration
-- Run this in Supabase SQL Editor to add the 7 new integration tables
-- Safe to run multiple times (uses IF NOT EXISTS)
-- ============================================================

-- DISCOUNT CODES (synced from Eventbrite & Humanitix)
CREATE TABLE IF NOT EXISTS public.discount_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL CHECK (platform IN ('eventbrite','humanitix','manual')),
  platform_id TEXT,
  event_id TEXT,
  code TEXT NOT NULL,
  discount_type TEXT DEFAULT 'percentage' CHECK (discount_type IN ('percentage','fixed')),
  discount_value NUMERIC DEFAULT 0,
  quantity_total INTEGER DEFAULT 0,
  quantity_used INTEGER DEFAULT 0,
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  status TEXT DEFAULT 'active' CHECK (status IN ('active','expired','disabled')),
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- TICKET REVENUE (aggregated per event per platform)
CREATE TABLE IF NOT EXISTS public.ticket_revenue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('eventbrite','humanitix','manual','authnet')),
  gross_revenue NUMERIC DEFAULT 0,
  net_revenue NUMERIC DEFAULT 0,
  fees NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  tickets_sold INTEGER DEFAULT 0,
  refunds_count INTEGER DEFAULT 0,
  refunds_amount NUMERIC DEFAULT 0,
  last_sync TIMESTAMPTZ,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- WP ORDERS (synced from WooCommerce)
CREATE TABLE IF NOT EXISTS public.wp_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wc_order_id TEXT UNIQUE,
  user_email TEXT NOT NULL,
  status TEXT DEFAULT 'completed',
  total NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  payment_method TEXT,
  line_items JSONB DEFAULT '[]',
  billing_name TEXT,
  order_date TIMESTAMPTZ,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- WP PRODUCTS (synced from WooCommerce)
CREATE TABLE IF NOT EXISTS public.wp_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wc_product_id TEXT UNIQUE,
  name TEXT NOT NULL,
  slug TEXT,
  status TEXT DEFAULT 'publish',
  product_type TEXT DEFAULT 'simple',
  price NUMERIC DEFAULT 0,
  regular_price NUMERIC DEFAULT 0,
  sale_price NUMERIC,
  description TEXT,
  short_description TEXT,
  image_url TEXT,
  stock_quantity INTEGER,
  stock_status TEXT DEFAULT 'instock',
  categories JSONB DEFAULT '[]',
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- WP COUPONS (synced from WooCommerce)
CREATE TABLE IF NOT EXISTS public.wp_coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wc_coupon_id TEXT UNIQUE,
  code TEXT NOT NULL,
  discount_type TEXT DEFAULT 'percent',
  amount NUMERIC DEFAULT 0,
  usage_count INTEGER DEFAULT 0,
  usage_limit INTEGER,
  expiry_date TIMESTAMPTZ,
  product_ids JSONB DEFAULT '[]',
  description TEXT,
  status TEXT DEFAULT 'active',
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- CIRCLE SPACES (from Circle.so)
CREATE TABLE IF NOT EXISTS public.circle_spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_space_id TEXT UNIQUE,
  name TEXT NOT NULL,
  slug TEXT,
  description TEXT,
  space_type TEXT,
  is_private BOOLEAN DEFAULT FALSE,
  member_count INTEGER DEFAULT 0,
  post_count INTEGER DEFAULT 0,
  image_url TEXT,
  last_sync TIMESTAMPTZ,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

-- CIRCLE POSTS (from Circle.so)
CREATE TABLE IF NOT EXISTS public.circle_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circle_post_id TEXT UNIQUE,
  space_id TEXT,
  space_name TEXT,
  title TEXT,
  body_preview TEXT,
  author_name TEXT,
  author_email TEXT,
  post_type TEXT DEFAULT 'discussion',
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  is_pinned BOOLEAN DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);


-- Triggers (update_updated_date must already exist)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'discount_codes_updated') THEN
    CREATE TRIGGER discount_codes_updated BEFORE UPDATE ON public.discount_codes
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'ticket_revenue_updated') THEN
    CREATE TRIGGER ticket_revenue_updated BEFORE UPDATE ON public.ticket_revenue
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'wp_orders_updated') THEN
    CREATE TRIGGER wp_orders_updated BEFORE UPDATE ON public.wp_orders
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'wp_products_updated') THEN
    CREATE TRIGGER wp_products_updated BEFORE UPDATE ON public.wp_products
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'wp_coupons_updated') THEN
    CREATE TRIGGER wp_coupons_updated BEFORE UPDATE ON public.wp_coupons
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'circle_spaces_updated') THEN
    CREATE TRIGGER circle_spaces_updated BEFORE UPDATE ON public.circle_spaces
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'circle_posts_updated') THEN
    CREATE TRIGGER circle_posts_updated BEFORE UPDATE ON public.circle_posts
      FOR EACH ROW EXECUTE FUNCTION update_updated_date();
  END IF;
END $$;


-- Row Level Security
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ticket_revenue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wp_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wp_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wp_coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.circle_posts ENABLE ROW LEVEL SECURITY;

-- Admin full access + Staff read access
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'discount_codes','ticket_revenue','wp_orders','wp_products',
      'wp_coupons','circle_spaces','circle_posts'
    ])
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS admin_all ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY admin_all ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
      tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS staff_read ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY staff_read ON public.%I FOR SELECT TO authenticated USING (public.is_staff())',
      tbl
    );
  END LOOP;
END $$;


-- Indexes
CREATE INDEX IF NOT EXISTS idx_discount_codes_event ON public.discount_codes (event_id);
CREATE INDEX IF NOT EXISTS idx_ticket_revenue_event ON public.ticket_revenue (event_id);
CREATE INDEX IF NOT EXISTS idx_wp_orders_email ON public.wp_orders (user_email);
CREATE INDEX IF NOT EXISTS idx_wp_products_status ON public.wp_products (status);
CREATE INDEX IF NOT EXISTS idx_circle_posts_space ON public.circle_posts (space_id);
CREATE INDEX IF NOT EXISTS idx_circle_posts_published ON public.circle_posts (published_at);
