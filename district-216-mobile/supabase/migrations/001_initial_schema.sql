-- District 216 — Full Supabase Schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New Query)

-- ============================================================
-- USERS (linked to Supabase Auth)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text,
  role text DEFAULT 'user',
  avatar_url text,
  created_at timestamptz DEFAULT now()
);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO users (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'user')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- EVENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  description text,
  type text,                -- district_house, marquee, online
  event_type text,          -- regular, workshop, meetup, marquee, social, other
  category text,            -- interview, roundtable, screening, workshop, panel, experience
  date timestamptz,
  end_date timestamptz,
  location text,
  image_url text,
  image text,
  speaker_names text[],
  max_attendees int,
  required_membership_tier text,
  is_tonight_list boolean DEFAULT false,
  eventbrite_id text,
  humanitix_id text,
  ticket_url text,
  last_sync timestamptz,
  eventbrite_last_sync timestamptz,
  humanitix_last_sync timestamptz,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- MEMBERS
-- ============================================================
CREATE TABLE IF NOT EXISTS members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  full_name text,
  name text,
  membership_tier text,     -- online, tdh, marquee, business
  bio text,
  interests text[],
  avatar_url text,
  profile_photo_url text,
  joined_date timestamptz,
  guests_remaining int DEFAULT 0,
  annual_guest_allowance int DEFAULT 0,
  wordpress_id text,
  circle_id text,
  circle_so_id text,
  last_sync_date timestamptz,
  assessment_data jsonb,
  assessment_completed boolean DEFAULT false,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- RSVPS
-- ============================================================
CREATE TABLE IF NOT EXISTS rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  user_email text,
  user_name text,
  status text DEFAULT 'going',   -- going, maybe, not_going, canceled
  guest_count int DEFAULT 0,
  check_in_code text,
  pin text,
  source text,                   -- app, eventbrite, humanitix, door_sale
  rsvp_date timestamptz,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- EVENT CHECK-INS
-- ============================================================
CREATE TABLE IF NOT EXISTS event_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  user_email text,
  user_name text,
  check_in_time timestamptz,
  check_in_method text,          -- qr_code, manual, kiosk, mobile_app
  is_vip boolean DEFAULT false,
  notes text,
  location text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VOLUNTEERS
-- ============================================================
CREATE TABLE IF NOT EXISTS volunteers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  name text,
  email text,
  role text,
  status text DEFAULT 'confirmed',  -- confirmed, checked_in, cancelled
  check_in_time timestamptz,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- COMPS (complimentary passes)
-- ============================================================
CREATE TABLE IF NOT EXISTS comps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  name text,
  email text,
  reason text,
  status text DEFAULT 'confirmed',  -- confirmed, checked_in, cancelled
  check_in_time timestamptz,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- GUEST ENTRIES
-- ============================================================
CREATE TABLE IF NOT EXISTS guest_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  member_email text,
  member_name text,
  guest_name text,
  check_in_time timestamptz,
  status text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VENDORS
-- ============================================================
CREATE TABLE IF NOT EXISTS vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  description text,
  logo_url text,
  banner_url text,
  category text,            -- food, beverage, merchandise, service, wellness, art
  menu_url text,
  contact_email text,
  contact_phone text,
  is_active boolean DEFAULT true,
  featured boolean DEFAULT false,
  tags text[],
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VENDOR CHECK-INS
-- ============================================================
CREATE TABLE IF NOT EXISTS vendor_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  vendor_name text,
  contact_person text,
  contact_email text,
  setup_location text,
  status text DEFAULT 'pending',   -- pending, checked_in
  check_in_time timestamptz,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- EVENT CHECKLIST TASKS
-- ============================================================
CREATE TABLE IF NOT EXISTS event_checklist_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  task_name text,
  task_category text,        -- equipment, breakdown, cleaning, security, other
  priority text,             -- high, medium, low
  notes text,
  assigned_volunteer_email text,
  is_completed boolean DEFAULT false,
  completed_by text,
  completed_at timestamptz,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  title text,
  message text,
  type text,
  is_read boolean DEFAULT false,
  action_url text,
  related_id text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- APP SETTINGS
-- ============================================================
CREATE TABLE IF NOT EXISTS app_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text,
  value jsonb,
  settings jsonb,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VOLUNTEER ROLES
-- ============================================================
CREATE TABLE IF NOT EXISTS volunteer_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  description text,
  responsibilities text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VOLUNTEER SHIFTS
-- ============================================================
CREATE TABLE IF NOT EXISTS volunteer_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  role_id uuid REFERENCES volunteer_roles(id) ON DELETE SET NULL,
  start_time timestamptz,
  end_time timestamptz,
  location text,
  max_volunteers int,
  special_instructions text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VOLUNTEER ASSIGNMENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS volunteer_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id uuid REFERENCES volunteer_shifts(id) ON DELETE CASCADE,
  volunteer_email text,
  volunteer_name text,
  status text DEFAULT 'assigned', -- assigned, confirmed, cancelled, completed
  reminder_sent boolean DEFAULT false,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VENUES
-- ============================================================
CREATE TABLE IF NOT EXISTS venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  address text,
  capacity int,
  description text,
  contact_info text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- ARTICLES
-- ============================================================
CREATE TABLE IF NOT EXISTS articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  content text,
  excerpt text,
  cover_image text,
  author text,
  category text,             -- research, community, healing, policy, culture, science
  published_date timestamptz,
  tags text[],
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- CHAT MESSAGES
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message text,
  content text,
  user_email text,
  user_name text,
  channel text,              -- general, events, research, integration, local_meetups
  reply_to uuid,
  created_at timestamptz DEFAULT now(),
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- MEDIA FILES
-- ============================================================
CREATE TABLE IF NOT EXISTS media_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  description text,
  file_url text,
  type text,                 -- image, video, document, audio
  category text,             -- event, article, general, logo, marketing
  tags text[],
  file_size bigint,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- ORDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  order_number text,
  items jsonb,               -- [{name, quantity, price}]
  total numeric(10,2),
  status text DEFAULT 'pending',  -- pending, completed, refunded, cancelled
  payment_method text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- VIDEOS
-- ============================================================
CREATE TABLE IF NOT EXISTS videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  description text,
  video_url text,
  thumbnail_url text,
  speaker_name text,
  duration_minutes int,
  category text,             -- interview, workshop, panel, marquee_event, district_house
  event_date timestamptz,
  view_count int DEFAULT 0,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- SUBSCRIPTIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  membership_tier text,
  status text DEFAULT 'active',   -- active, cancelled, expired, pending
  billing_cycle text,             -- monthly, yearly
  amount numeric(10,2),
  start_date timestamptz,
  end_date timestamptz,
  auto_renew boolean DEFAULT true,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- ADDRESSES
-- ============================================================
CREATE TABLE IF NOT EXISTS addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  type text,                 -- billing, shipping
  street_address text,
  city text,
  state text,
  zip_code text,
  country text DEFAULT 'US',
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- PAYMENT METHODS
-- ============================================================
CREATE TABLE IF NOT EXISTS payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  type text,                 -- card, bank_account, paypal
  last_four text,
  brand text,
  expiry_month int,
  expiry_year int,
  is_default boolean DEFAULT false,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- CART ITEMS
-- ============================================================
CREATE TABLE IF NOT EXISTS cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  product_name text,
  product_id text,
  quantity int DEFAULT 1,
  price numeric(10,2),
  image_url text,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- SUBSCRIPTION PLANS
-- ============================================================
CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  tier text,                 -- online, tdh, marquee, business
  price numeric(10,2),
  billing_cycle text,        -- monthly, yearly
  description text,
  features jsonb,
  is_active boolean DEFAULT true,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- PRODUCTS
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  description text,
  price numeric(10,2),
  image_url text,
  category text,
  in_stock boolean DEFAULT true,
  quantity int DEFAULT 0,
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- GALLERY PHOTOS
-- ============================================================
CREATE TABLE IF NOT EXISTS gallery_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text,
  description text,
  image_url text,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  photographer text,
  tags text[],
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- PROFILE UPDATES
-- ============================================================
CREATE TABLE IF NOT EXISTS profile_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email text,
  field_name text,
  old_value text,
  new_value text,
  status text DEFAULT 'pending',  -- pending, approved, rejected
  created_by text,
  created_date timestamptz DEFAULT now()
);

-- ============================================================
-- INDEXES for common queries
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_events_date ON events(date);
CREATE INDEX IF NOT EXISTS idx_events_tonight ON events(is_tonight_list) WHERE is_tonight_list = true;
CREATE INDEX IF NOT EXISTS idx_rsvps_event ON rsvps(event_id);
CREATE INDEX IF NOT EXISTS idx_rsvps_pin ON rsvps(pin);
CREATE INDEX IF NOT EXISTS idx_event_check_ins_event ON event_check_ins(event_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_event ON volunteers(event_id);
CREATE INDEX IF NOT EXISTS idx_comps_event ON comps(event_id);
CREATE INDEX IF NOT EXISTS idx_guest_entries_event ON guest_entries(event_id);
CREATE INDEX IF NOT EXISTS idx_vendor_check_ins_event ON vendor_check_ins(event_id);
CREATE INDEX IF NOT EXISTS idx_checklist_tasks_event ON event_checklist_tasks(event_id);
CREATE INDEX IF NOT EXISTS idx_members_created_by ON members(created_by);
CREATE INDEX IF NOT EXISTS idx_members_email ON members(user_email);
CREATE INDEX IF NOT EXISTS idx_chat_messages_channel ON chat_messages(channel);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_email);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_email);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_email);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE comps ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendor_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_checklist_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE profile_updates ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Authenticated users have full access
-- (Matches Base44 behavior where any logged-in user can CRUD)

-- Helper: allow all for authenticated users
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'users','events','members','rsvps','event_check_ins',
      'volunteers','comps','guest_entries','vendors','vendor_check_ins',
      'event_checklist_tasks','notifications','app_settings',
      'volunteer_roles','volunteer_shifts','volunteer_assignments',
      'venues','articles','chat_messages','media_files','orders',
      'videos','subscriptions','addresses','payment_methods','cart_items',
      'subscription_plans','products','gallery_photos','profile_updates'
    ])
  LOOP
    EXECUTE format('
      CREATE POLICY "Allow authenticated read" ON %I FOR SELECT TO authenticated USING (true);
      CREATE POLICY "Allow authenticated insert" ON %I FOR INSERT TO authenticated WITH CHECK (true);
      CREATE POLICY "Allow authenticated update" ON %I FOR UPDATE TO authenticated USING (true);
      CREATE POLICY "Allow authenticated delete" ON %I FOR DELETE TO authenticated USING (true);
    ', tbl, tbl, tbl, tbl);
  END LOOP;
END;
$$;

-- Public read access for content tables (events, articles, videos, vendors, venues)
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY['events','articles','videos','vendors','venues','products','gallery_photos','subscription_plans'])
  LOOP
    EXECUTE format('
      CREATE POLICY "Allow public read" ON %I FOR SELECT TO anon USING (true);
    ', tbl);
  END LOOP;
END;
$$;
