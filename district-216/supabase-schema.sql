-- District 216 — Supabase Schema Migration
-- Run this in the Supabase SQL Editor (Dashboard > SQL Editor)
-- ============================================================

-- 1. Helper functions
-- -------------------

CREATE OR REPLACE FUNCTION update_updated_date()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_date = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION set_created_by()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.created_by IS NULL THEN
    NEW.created_by = auth.email();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- 2. Tables
-- ---------

-- USERS (linked to auth.users)
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT,
  role TEXT DEFAULT 'member' CHECK (role IN ('admin','manager','volunteer','member')),
  wordpress_id TEXT,
  circle_so_id TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER users_updated BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- Auto-create user profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Role helper functions (must come after users table)
CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((public.get_user_role() = 'admin'), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((public.get_user_role() IN ('admin', 'manager')), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE;


-- EVENTS
CREATE TABLE public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  event_type TEXT,
  category TEXT,
  date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  location TEXT,
  image_url TEXT,
  speaker_names JSONB DEFAULT '[]',
  max_attendees INTEGER,
  required_tier TEXT,
  is_tonight_list BOOLEAN DEFAULT FALSE,
  eventbrite_id TEXT,
  eventbrite_event_id TEXT,
  eventbrite_url TEXT,
  eventbrite_discount_url TEXT,
  eventbrite_last_sync TIMESTAMPTZ,
  humanitix_id TEXT,
  humanitix_event_id TEXT,
  humanitix_url TEXT,
  humanitix_last_sync TIMESTAMPTZ,
  venue_id UUID,
  venue TEXT,
  capacity INTEGER,
  ticket_price NUMERIC(10,2),
  ticket_url TEXT,
  is_featured BOOLEAN DEFAULT FALSE,
  is_members_only BOOLEAN DEFAULT FALSE,
  membership_required BOOLEAN DEFAULT FALSE,
  is_recurring BOOLEAN DEFAULT FALSE,
  recurrence_pattern TEXT,
  recurrence_days JSONB,
  recurrence_end_date DATE,
  parent_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER events_updated BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER events_created_by BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- MEMBERS
CREATE TABLE public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_tier TEXT,
  bio TEXT,
  interests JSONB DEFAULT '[]',
  avatar_url TEXT,
  joined_date DATE,
  full_name TEXT,
  email TEXT,
  name TEXT,
  phone TEXT,
  role TEXT DEFAULT 'member',
  notes TEXT,
  profile_photo_url TEXT,
  guests_remaining INTEGER DEFAULT 0,
  guests_used_this_year INTEGER DEFAULT 0,
  annual_guest_allowance INTEGER DEFAULT 0,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  wordpress_id TEXT,
  circle_so_id TEXT,
  last_sync_date TIMESTAMPTZ,
  assessment_data JSONB,
  assessment_completed BOOLEAN DEFAULT FALSE,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER members_updated BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER members_created_by BEFORE INSERT ON public.members
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- ADDRESSES
CREATE TABLE public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  type TEXT CHECK (type IN ('billing','shipping')),
  street_address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  zip_code TEXT NOT NULL,
  country TEXT,
  is_default BOOLEAN DEFAULT FALSE,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER addresses_updated BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER addresses_created_by BEFORE INSERT ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- ARTICLES
CREATE TABLE public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT,
  cover_image_url TEXT,
  author_name TEXT,
  category TEXT CHECK (category IN ('research','community','healing','policy','culture','science')),
  published_date DATE,
  tags JSONB DEFAULT '[]',
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER articles_updated BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER articles_created_by BEFORE INSERT ON public.articles
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- APP_SETTINGS
CREATE TABLE public.app_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT NOT NULL,
  setting_value TEXT,
  description TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER app_settings_updated BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();


-- CART_ITEMS
CREATE TABLE public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  product_id UUID,
  quantity INTEGER DEFAULT 1,
  size TEXT,
  color TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER cart_items_updated BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER cart_items_created_by BEFORE INSERT ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- CHAT_MESSAGES
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  channel TEXT DEFAULT 'general' CHECK (channel IN ('general','events','research','integration','local_meetups')),
  reply_to TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER chat_messages_updated BEFORE UPDATE ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER chat_messages_created_by BEFORE INSERT ON public.chat_messages
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- COMPS
CREATE TABLE public.comps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  name TEXT,
  email TEXT,
  phone TEXT,
  role TEXT,
  notes TEXT,
  status TEXT DEFAULT 'pending',
  check_in_time TIMESTAMPTZ,
  approved_by TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER comps_updated BEFORE UPDATE ON public.comps
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER comps_created_by BEFORE INSERT ON public.comps
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- EVENT_CHECK_INS
CREATE TABLE public.event_check_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  check_in_time TIMESTAMPTZ DEFAULT NOW(),
  checked_out_at TIMESTAMPTZ,
  check_in_method TEXT CHECK (check_in_method IN ('qr_code','qr','qr_scan','manual','kiosk','mobile_app','pin')),
  is_vip BOOLEAN DEFAULT FALSE,
  notes TEXT,
  location TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER event_check_ins_updated BEFORE UPDATE ON public.event_check_ins
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER event_check_ins_created_by BEFORE INSERT ON public.event_check_ins
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- EVENT_CHECKLIST_TASKS
CREATE TABLE public.event_checklist_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  task_name TEXT,
  task_category TEXT,
  description TEXT,
  notes TEXT,
  is_completed BOOLEAN DEFAULT FALSE,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  completed_by TEXT,
  assigned_volunteer_email TEXT,
  assigned_volunteer_name TEXT,
  due_time TIMESTAMPTZ,
  priority TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER event_checklist_tasks_updated BEFORE UPDATE ON public.event_checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER event_checklist_tasks_created_by BEFORE INSERT ON public.event_checklist_tasks
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- GALLERY_PHOTOS
CREATE TABLE public.gallery_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  photo_url TEXT,
  title TEXT,
  description TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER gallery_photos_updated BEFORE UPDATE ON public.gallery_photos
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER gallery_photos_created_by BEFORE INSERT ON public.gallery_photos
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- GUEST_ENTRIES
CREATE TABLE public.guest_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  member_email TEXT NOT NULL,
  member_name TEXT NOT NULL,
  guest_name TEXT NOT NULL,
  check_in_time TIMESTAMPTZ,
  status TEXT DEFAULT 'pending',
  notes TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER guest_entries_updated BEFORE UPDATE ON public.guest_entries
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER guest_entries_created_by BEFORE INSERT ON public.guest_entries
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- MEDIA_FILES
CREATE TABLE public.media_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('image','video','document','audio')),
  category TEXT CHECK (category IN ('event','article','general','logo','marketing')),
  tags JSONB DEFAULT '[]',
  file_size NUMERIC,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER media_files_updated BEFORE UPDATE ON public.media_files
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER media_files_created_by BEFORE INSERT ON public.media_files
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  title TEXT,
  message TEXT,
  type TEXT CHECK (type IN ('event','rsvp','membership','system','task','community','volunteer','message','volunteer_message')),
  read BOOLEAN DEFAULT FALSE,
  is_read BOOLEAN DEFAULT FALSE,
  channel TEXT DEFAULT 'in_app',
  email_sent BOOLEAN DEFAULT FALSE,
  push_sent BOOLEAN DEFAULT FALSE,
  email_sent_at TIMESTAMPTZ,
  push_sent_at TIMESTAMPTZ,
  template_slug TEXT,
  metadata JSONB DEFAULT '{}',
  action_url TEXT,
  related_id TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER notifications_updated BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();


-- ORDERS
CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  order_number TEXT NOT NULL,
  items JSONB DEFAULT '[]',
  total NUMERIC NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','completed','refunded','cancelled')),
  payment_method TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER orders_updated BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER orders_created_by BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- PAYMENT_METHODS
CREATE TABLE public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('card','bank_account','paypal')),
  last_four TEXT NOT NULL,
  brand TEXT,
  expiry_month TEXT,
  expiry_year TEXT,
  is_default BOOLEAN DEFAULT FALSE,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER payment_methods_updated BEFORE UPDATE ON public.payment_methods
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER payment_methods_created_by BEFORE INSERT ON public.payment_methods
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- PRODUCTS
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  description TEXT,
  category TEXT,
  price NUMERIC,
  image_url TEXT,
  featured BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER products_updated BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER products_created_by BEFORE INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- PROFILE_UPDATES
CREATE TABLE public.profile_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  user_name TEXT,
  content TEXT,
  likes INTEGER DEFAULT 0,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER profile_updates_updated BEFORE UPDATE ON public.profile_updates
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER profile_updates_created_by BEFORE INSERT ON public.profile_updates
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- RSVPS
CREATE TABLE public.rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT,
  status TEXT DEFAULT 'going' CHECK (status IN ('going','maybe','not_going')),
  guest_count INTEGER DEFAULT 0,
  check_in_code TEXT,
  pin TEXT,
  source TEXT DEFAULT 'app',
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER rsvps_updated BEFORE UPDATE ON public.rsvps
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER rsvps_created_by BEFORE INSERT ON public.rsvps
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- SUBSCRIPTIONS
CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  membership_tier TEXT NOT NULL CHECK (membership_tier IN ('online','tdh','marquee','business')),
  status TEXT DEFAULT 'active' CHECK (status IN ('active','cancelled','expired','pending')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly','yearly')),
  amount NUMERIC NOT NULL,
  start_date DATE,
  end_date DATE,
  auto_renew BOOLEAN DEFAULT TRUE,
  authnet_subscription_id TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER subscriptions_updated BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER subscriptions_created_by BEFORE INSERT ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- SUBSCRIPTION_PLANS
CREATE TABLE public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_id TEXT,
  name TEXT,
  description TEXT,
  monthly_price NUMERIC,
  yearly_price NUMERIC,
  features JSONB DEFAULT '[]',
  image_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  is_popular BOOLEAN DEFAULT FALSE,
  sort_order INTEGER DEFAULT 0,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER subscription_plans_updated BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();


-- VENDORS
CREATE TABLE public.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  logo_url TEXT,
  banner_url TEXT,
  category TEXT NOT NULL CHECK (category IN ('food','beverage','merchandise','service','wellness','art')),
  menu_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  featured BOOLEAN DEFAULT FALSE,
  tags JSONB DEFAULT '[]',
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER vendors_updated BEFORE UPDATE ON public.vendors
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER vendors_created_by BEFORE INSERT ON public.vendors
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- VENDOR_CHECK_INS
CREATE TABLE public.vendor_check_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  vendor_id TEXT,
  vendor_name TEXT,
  contact_person TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  setup_location TEXT,
  equipment_notes TEXT,
  category TEXT,
  notes TEXT,
  check_in_time TIMESTAMPTZ,
  check_out_time TIMESTAMPTZ,
  status TEXT DEFAULT 'checked_in',
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER vendor_check_ins_updated BEFORE UPDATE ON public.vendor_check_ins
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER vendor_check_ins_created_by BEFORE INSERT ON public.vendor_check_ins
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- VENUES
CREATE TABLE public.venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  capacity INTEGER,
  description TEXT,
  amenities JSONB DEFAULT '[]',
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER venues_updated BEFORE UPDATE ON public.venues
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER venues_created_by BEFORE INSERT ON public.venues
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- VIDEOS
CREATE TABLE public.videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  thumbnail_url TEXT,
  speaker_name TEXT,
  duration_minutes NUMERIC,
  category TEXT CHECK (category IN ('interview','workshop','panel','marquee_event','district_house')),
  event_date DATE,
  views INTEGER DEFAULT 0,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER videos_updated BEFORE UPDATE ON public.videos
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER videos_created_by BEFORE INSERT ON public.videos
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- VOLUNTEERS
CREATE TABLE public.volunteers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  name TEXT,
  email TEXT,
  phone TEXT,
  role TEXT,
  notes TEXT,
  profile_photo_url TEXT,
  status TEXT DEFAULT 'pending',
  check_in_time TIMESTAMPTZ,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER volunteers_updated BEFORE UPDATE ON public.volunteers
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER volunteers_created_by BEFORE INSERT ON public.volunteers
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- VOLUNTEER_ASSIGNMENTS
CREATE TABLE public.volunteer_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT,
  shift_id TEXT,
  role_id TEXT,
  role_name TEXT,
  volunteer_email TEXT,
  volunteer_name TEXT,
  status TEXT DEFAULT 'assigned',
  reminder_sent BOOLEAN DEFAULT FALSE,
  reminder_sent_date TIMESTAMPTZ,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER volunteer_assignments_updated BEFORE UPDATE ON public.volunteer_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER volunteer_assignments_created_by BEFORE INSERT ON public.volunteer_assignments
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- VOLUNTEER_ROLES
CREATE TABLE public.volunteer_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  description TEXT,
  required_skills JSONB DEFAULT '[]',
  positions_needed INTEGER DEFAULT 1,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER volunteer_roles_updated BEFORE UPDATE ON public.volunteer_roles
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();


-- VOLUNTEER_SHIFTS
CREATE TABLE public.volunteer_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT,
  role_id TEXT,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  location TEXT,
  positions_available INTEGER DEFAULT 1,
  positions_filled INTEGER DEFAULT 0,
  special_instructions TEXT,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);
CREATE TRIGGER volunteer_shifts_updated BEFORE UPDATE ON public.volunteer_shifts
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();
CREATE TRIGGER volunteer_shifts_created_by BEFORE INSERT ON public.volunteer_shifts
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- 3. Row Level Security
-- ---------------------

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_checklist_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_shifts ENABLE ROW LEVEL SECURITY;

-- Admins can do everything on all tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'users','events','members','addresses','articles','app_settings',
      'cart_items','chat_messages','comps','event_check_ins','event_checklist_tasks',
      'gallery_photos','guest_entries','media_files','notifications','orders',
      'payment_methods','products','profile_updates','rsvps','subscriptions',
      'subscription_plans','vendors','vendor_check_ins','venues','videos',
      'volunteers','volunteer_assignments','volunteer_roles','volunteer_shifts'
    ])
  LOOP
    EXECUTE format('CREATE POLICY admin_all ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', tbl);
  END LOOP;
END $$;

-- Authenticated users can read most tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'events','articles','app_settings','chat_messages','media_files',
      'products','subscription_plans','vendors','venues','videos',
      'volunteer_roles'
    ])
  LOOP
    EXECUTE format('CREATE POLICY auth_read ON public.%I FOR SELECT TO authenticated USING (true)', tbl);
  END LOOP;
END $$;

-- Users can read their own profile
CREATE POLICY users_read_own ON public.users
  FOR SELECT TO authenticated USING (id = auth.uid());

-- Users can update their own profile (but NOT role — prevents privilege escalation)
CREATE POLICY users_update_own ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND (
      role IS NOT DISTINCT FROM (SELECT role FROM public.users WHERE id = auth.uid())
      OR public.is_admin()
    )
  );

-- Staff can read all users
CREATE POLICY staff_read_users ON public.users
  FOR SELECT TO authenticated USING (public.is_staff());

-- User-specific tables: own data only
CREATE POLICY own_addresses ON public.addresses FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());
CREATE POLICY own_cart_items ON public.cart_items FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());
CREATE POLICY own_payment_methods ON public.payment_methods FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());
CREATE POLICY own_orders_read ON public.orders FOR SELECT TO authenticated
  USING (user_email = auth.email());
CREATE POLICY own_notifications ON public.notifications FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());
CREATE POLICY own_gallery ON public.gallery_photos FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());
CREATE POLICY own_profile_updates ON public.profile_updates FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());

-- Members: own read + staff full CRUD (including role changes)
CREATE POLICY own_members ON public.members FOR SELECT TO authenticated
  USING (created_by = auth.email());
CREATE POLICY staff_members ON public.members FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Subscriptions: own + staff read
CREATE POLICY own_subscriptions ON public.subscriptions FOR SELECT TO authenticated
  USING (user_email = auth.email());
CREATE POLICY staff_read_subscriptions ON public.subscriptions FOR SELECT TO authenticated
  USING (public.is_staff());

-- RSVPs: authenticated can create, own read/update, staff all
CREATE POLICY auth_create_rsvps ON public.rsvps FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY own_rsvps ON public.rsvps FOR SELECT TO authenticated USING (user_email = auth.email());
CREATE POLICY own_update_rsvps ON public.rsvps FOR UPDATE TO authenticated USING (user_email = auth.email());
CREATE POLICY staff_rsvps ON public.rsvps FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Chat messages: all can read + create
CREATE POLICY auth_create_chat ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (true);

-- Event check-ins: staff + volunteers
CREATE POLICY staff_event_check_ins ON public.event_check_ins FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY volunteer_event_check_ins ON public.event_check_ins FOR ALL TO authenticated
  USING (public.get_user_role() IN ('volunteer','admin','manager'))
  WITH CHECK (public.get_user_role() IN ('volunteer','admin','manager'));

-- Staff-managed tables
CREATE POLICY staff_comps ON public.comps FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY staff_guest_entries ON public.guest_entries FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY staff_checklist ON public.event_checklist_tasks FOR ALL TO authenticated
  USING (public.get_user_role() IN ('volunteer','admin','manager'))
  WITH CHECK (public.get_user_role() IN ('volunteer','admin','manager'));
CREATE POLICY staff_volunteers ON public.volunteers FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY staff_vol_assignments ON public.volunteer_assignments FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY staff_vol_shifts ON public.volunteer_shifts FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY staff_vendor_check_ins ON public.vendor_check_ins FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Events: all authenticated can read, staff can write
CREATE POLICY staff_write_events ON public.events FOR INSERT TO authenticated
  WITH CHECK (public.is_staff());
CREATE POLICY staff_update_events ON public.events FOR UPDATE TO authenticated
  USING (public.is_staff());
CREATE POLICY staff_delete_events ON public.events FOR DELETE TO authenticated
  USING (public.is_staff());

-- Orders: staff can create (for door sales etc.)
CREATE POLICY staff_orders ON public.orders FOR ALL TO authenticated
  USING (public.is_staff()) WITH CHECK (public.is_staff());


-- 4. Storage bucket
-- -----------------
INSERT INTO storage.buckets (id, name, public) VALUES ('uploads', 'uploads', true)
  ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_auth_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'uploads');
CREATE POLICY storage_public_read ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'uploads');


-- 5. Integration Tables
-- ---------------------

-- DISCOUNT CODES (synced from Eventbrite & Humanitix)
CREATE TABLE public.discount_codes (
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
CREATE TRIGGER discount_codes_updated BEFORE UPDATE ON public.discount_codes
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- TICKET REVENUE (aggregated per event per platform)
CREATE TABLE public.ticket_revenue (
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
CREATE TRIGGER ticket_revenue_updated BEFORE UPDATE ON public.ticket_revenue
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- WP ORDERS (synced from WooCommerce)
CREATE TABLE public.wp_orders (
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
CREATE TRIGGER wp_orders_updated BEFORE UPDATE ON public.wp_orders
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- WP PRODUCTS (synced from WooCommerce)
CREATE TABLE public.wp_products (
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
CREATE TRIGGER wp_products_updated BEFORE UPDATE ON public.wp_products
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- WP COUPONS (synced from WooCommerce)
CREATE TABLE public.wp_coupons (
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
CREATE TRIGGER wp_coupons_updated BEFORE UPDATE ON public.wp_coupons
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- CIRCLE SPACES (from Circle.so)
CREATE TABLE public.circle_spaces (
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
CREATE TRIGGER circle_spaces_updated BEFORE UPDATE ON public.circle_spaces
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- CIRCLE POSTS (from Circle.so)
CREATE TABLE public.circle_posts (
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
CREATE TRIGGER circle_posts_updated BEFORE UPDATE ON public.circle_posts
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();


-- 6. Indexes
-- ----------
CREATE INDEX idx_events_date ON public.events (date);
CREATE INDEX idx_events_event_type ON public.events (event_type);
CREATE INDEX idx_events_tonight ON public.events (is_tonight_list) WHERE is_tonight_list = TRUE;
CREATE INDEX idx_rsvps_event ON public.rsvps (event_id);
CREATE INDEX idx_rsvps_email ON public.rsvps (user_email);
CREATE INDEX idx_event_check_ins_event ON public.event_check_ins (event_id);
CREATE INDEX idx_members_created_by ON public.members (created_by);
CREATE INDEX idx_subscriptions_email ON public.subscriptions (user_email);
CREATE INDEX idx_orders_email ON public.orders (user_email);
CREATE INDEX idx_notifications_email ON public.notifications (user_email);
CREATE INDEX idx_volunteers_event ON public.volunteers (event_id);
CREATE INDEX idx_comps_event ON public.comps (event_id);
CREATE INDEX idx_guest_entries_event ON public.guest_entries (event_id);
CREATE INDEX idx_chat_messages_channel ON public.chat_messages (channel);
CREATE INDEX idx_cart_items_email ON public.cart_items (user_email);
CREATE INDEX idx_vendor_check_ins_event ON public.vendor_check_ins (event_id);
CREATE INDEX idx_volunteer_assignments_shift ON public.volunteer_assignments (shift_id);
CREATE INDEX idx_volunteer_shifts_event ON public.volunteer_shifts (event_id);
CREATE INDEX idx_discount_codes_event ON public.discount_codes (event_id);
CREATE INDEX idx_ticket_revenue_event ON public.ticket_revenue (event_id);
CREATE INDEX idx_wp_orders_email ON public.wp_orders (user_email);
CREATE INDEX idx_wp_products_status ON public.wp_products (status);
CREATE INDEX idx_circle_posts_space ON public.circle_posts (space_id);
CREATE INDEX idx_circle_posts_published ON public.circle_posts (published_at);
