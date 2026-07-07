-- ============================================================
-- Migration 009: Fix schema columns + role-based RLS policies
-- Fixes event editing, member role changes, and missing columns
-- Run in Supabase SQL Editor (Dashboard → SQL Editor)
-- ============================================================

-- ============================================================
-- 1. ROLE HELPER FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM public.users WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((public.get_user_role() IN ('admin')), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((public.get_user_role() IN ('admin', 'manager')), false);
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================================
-- 2. ADD MISSING COLUMNS TO EVENTS
-- ============================================================

-- Columns the mobile app expects but the schema is missing
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS end_date TIMESTAMPTZ;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS ticket_price NUMERIC(10,2);
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS ticket_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_members_only BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS capacity INTEGER;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue_id UUID;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS venue TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_discount_url TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- App form uses eventbrite_event_id / humanitix_event_id but DB has eventbrite_id / humanitix_id
-- Add the columns the app expects (keeps both for backward compat)
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS eventbrite_event_id TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS humanitix_event_id TEXT;

-- Recurring event support
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS membership_required BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT false;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS recurrence_pattern TEXT;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS recurrence_days JSONB;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS recurrence_end_date DATE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS parent_event_id UUID REFERENCES public.events(id) ON DELETE SET NULL;

-- Auto-update updated_date on events
CREATE OR REPLACE FUNCTION update_updated_date()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_date = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_updated ON public.events;
CREATE TRIGGER events_updated BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- Auto-set created_by from auth.email()
CREATE OR REPLACE FUNCTION set_created_by()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.created_by IS NULL THEN
    NEW.created_by = auth.email();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS events_created_by ON public.events;
CREATE TRIGGER events_created_by BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- ============================================================
-- 3. ADD MISSING COLUMNS TO MEMBERS
-- ============================================================

ALTER TABLE public.members ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS guests_used_this_year INTEGER DEFAULT 0;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

DROP TRIGGER IF EXISTS members_updated ON public.members;
CREATE TRIGGER members_updated BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

DROP TRIGGER IF EXISTS members_created_by ON public.members;
CREATE TRIGGER members_created_by BEFORE INSERT ON public.members
  FOR EACH ROW EXECUTE FUNCTION set_created_by();


-- ============================================================
-- 4. ADD MISSING COLUMNS TO USERS
-- ============================================================

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- Ensure role column has correct CHECK constraint
-- (Safely add column if it doesn't exist; existing ones are left alone)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'
  ) THEN
    ALTER TABLE public.users ADD COLUMN role TEXT DEFAULT 'member';
  END IF;
END $$;

DROP TRIGGER IF EXISTS users_updated ON public.users;
CREATE TRIGGER users_updated BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- Auto-create user profile on auth signup (idempotent)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
    'member'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();


-- ============================================================
-- 5. ADD MISSING COLUMNS TO OTHER TABLES
-- ============================================================

-- event_check_ins: ensure updated_date exists
ALTER TABLE public.event_check_ins ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- rsvps: ensure source and rsvp_date exist
ALTER TABLE public.rsvps ADD COLUMN IF NOT EXISTS source TEXT;
ALTER TABLE public.rsvps ADD COLUMN IF NOT EXISTS rsvp_date TIMESTAMPTZ;
ALTER TABLE public.rsvps ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- vendors: updated_date
ALTER TABLE public.vendors ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- venues: updated_date
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- volunteers: phone and notes
ALTER TABLE public.volunteers ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.volunteers ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.volunteers ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;
ALTER TABLE public.volunteers ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- notifications: read column (app may use 'read' or 'is_read')
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read BOOLEAN DEFAULT false;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- vendor_check_ins: vendor_id
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS vendor_id TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS vendor_name TEXT;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS check_out_time TIMESTAMPTZ;
ALTER TABLE public.vendor_check_ins ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- volunteer_assignments: event_id, role_id, role_name
ALTER TABLE public.volunteer_assignments ADD COLUMN IF NOT EXISTS event_id TEXT;
ALTER TABLE public.volunteer_assignments ADD COLUMN IF NOT EXISTS role_id TEXT;
ALTER TABLE public.volunteer_assignments ADD COLUMN IF NOT EXISTS role_name TEXT;
ALTER TABLE public.volunteer_assignments ADD COLUMN IF NOT EXISTS reminder_sent_date TIMESTAMPTZ;
ALTER TABLE public.volunteer_assignments ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- volunteer_shifts: positions_available, positions_filled
ALTER TABLE public.volunteer_shifts ADD COLUMN IF NOT EXISTS positions_available INTEGER DEFAULT 1;
ALTER TABLE public.volunteer_shifts ADD COLUMN IF NOT EXISTS positions_filled INTEGER DEFAULT 0;
ALTER TABLE public.volunteer_shifts ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();

-- volunteer_roles: required_skills, positions_needed
ALTER TABLE public.volunteer_roles ADD COLUMN IF NOT EXISTS required_skills JSONB DEFAULT '[]';
ALTER TABLE public.volunteer_roles ADD COLUMN IF NOT EXISTS positions_needed INTEGER DEFAULT 1;
ALTER TABLE public.volunteer_roles ADD COLUMN IF NOT EXISTS updated_date TIMESTAMPTZ DEFAULT now();


-- ============================================================
-- 6. DROP OVERLY PERMISSIVE POLICIES
-- ============================================================

-- Drop the wide-open "Allow authenticated *" policies from 001_initial_schema
DO $$
DECLARE
  tbl text;
  pol text;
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
    FOR pol IN
      SELECT unnest(ARRAY[
        'Allow authenticated read',
        'Allow authenticated insert',
        'Allow authenticated update',
        'Allow authenticated delete'
      ])
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol, tbl);
    END LOOP;
  END LOOP;
END;
$$;

-- Also drop any stale policies from supabase-schema.sql if they were applied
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
    EXECUTE format('DROP POLICY IF EXISTS admin_all ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS auth_read ON public.%I', tbl);
  END LOOP;
END;
$$;

-- Drop specific named policies that may exist
DROP POLICY IF EXISTS users_read_own ON public.users;
DROP POLICY IF EXISTS users_update_own ON public.users;
DROP POLICY IF EXISTS staff_read_users ON public.users;
DROP POLICY IF EXISTS own_addresses ON public.addresses;
DROP POLICY IF EXISTS own_cart_items ON public.cart_items;
DROP POLICY IF EXISTS own_payment_methods ON public.payment_methods;
DROP POLICY IF EXISTS own_orders_read ON public.orders;
DROP POLICY IF EXISTS own_notifications ON public.notifications;
DROP POLICY IF EXISTS own_gallery ON public.gallery_photos;
DROP POLICY IF EXISTS own_profile_updates ON public.profile_updates;
DROP POLICY IF EXISTS own_members ON public.members;
DROP POLICY IF EXISTS staff_read_members ON public.members;
DROP POLICY IF EXISTS own_subscriptions ON public.subscriptions;
DROP POLICY IF EXISTS staff_read_subscriptions ON public.subscriptions;
DROP POLICY IF EXISTS auth_create_rsvps ON public.rsvps;
DROP POLICY IF EXISTS own_rsvps ON public.rsvps;
DROP POLICY IF EXISTS own_update_rsvps ON public.rsvps;
DROP POLICY IF EXISTS staff_rsvps ON public.rsvps;
DROP POLICY IF EXISTS auth_create_chat ON public.chat_messages;
DROP POLICY IF EXISTS staff_event_check_ins ON public.event_check_ins;
DROP POLICY IF EXISTS volunteer_event_check_ins ON public.event_check_ins;
DROP POLICY IF EXISTS staff_comps ON public.comps;
DROP POLICY IF EXISTS staff_guest_entries ON public.guest_entries;
DROP POLICY IF EXISTS staff_checklist ON public.event_checklist_tasks;
DROP POLICY IF EXISTS staff_volunteers ON public.volunteers;
DROP POLICY IF EXISTS staff_vol_assignments ON public.volunteer_assignments;
DROP POLICY IF EXISTS staff_vol_shifts ON public.volunteer_shifts;
DROP POLICY IF EXISTS staff_vendor_check_ins ON public.vendor_check_ins;
DROP POLICY IF EXISTS staff_write_events ON public.events;
DROP POLICY IF EXISTS staff_update_events ON public.events;
DROP POLICY IF EXISTS staff_delete_events ON public.events;
DROP POLICY IF EXISTS staff_orders ON public.orders;

-- Drop anon policies
DROP POLICY IF EXISTS anon_read_events ON public.events;
DROP POLICY IF EXISTS anon_read_plans ON public.subscription_plans;
DROP POLICY IF EXISTS anon_read_venues ON public.venues;
DROP POLICY IF EXISTS anon_read_articles ON public.articles;
DROP POLICY IF EXISTS anon_read_videos ON public.videos;
DROP POLICY IF EXISTS anon_read_settings ON public.app_settings;
DROP POLICY IF EXISTS anon_read_vendors ON public.vendors;
DROP POLICY IF EXISTS anon_read_products ON public.products;
DROP POLICY IF EXISTS anon_read_volunteer_roles ON public.volunteer_roles;
DROP POLICY IF EXISTS "Allow public read" ON public.events;
DROP POLICY IF EXISTS "Allow public read" ON public.articles;
DROP POLICY IF EXISTS "Allow public read" ON public.videos;
DROP POLICY IF EXISTS "Allow public read" ON public.vendors;
DROP POLICY IF EXISTS "Allow public read" ON public.venues;
DROP POLICY IF EXISTS "Allow public read" ON public.products;
DROP POLICY IF EXISTS "Allow public read" ON public.gallery_photos;
DROP POLICY IF EXISTS "Allow public read" ON public.subscription_plans;


-- ============================================================
-- 7. ENABLE RLS ON ALL TABLES
-- ============================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_check_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_checklist_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_updates ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 8. NEW ROLE-BASED RLS POLICIES
-- ============================================================

-- ── ADMIN: full access to ALL tables ──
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
    EXECUTE format(
      'CREATE POLICY admin_full_access ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
      tbl
    );
  END LOOP;
END;
$$;


-- ── USERS TABLE ──

-- Users can read their own profile
CREATE POLICY users_read_own ON public.users
  FOR SELECT TO authenticated USING (id = auth.uid());

-- Staff can read all user profiles
CREATE POLICY users_staff_read_all ON public.users
  FOR SELECT TO authenticated USING (public.is_staff());

-- Users can update own profile EXCEPT role (prevent privilege escalation)
CREATE POLICY users_update_own_safe ON public.users
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND (
      -- Allow if role isn't changing
      role IS NOT DISTINCT FROM (SELECT role FROM public.users WHERE id = auth.uid())
      -- Or if user is admin (admins handled by admin_full_access but this is a safety net)
      OR public.is_admin()
    )
  );


-- ── EVENTS TABLE ──

-- All authenticated users can read events
CREATE POLICY events_auth_read ON public.events
  FOR SELECT TO authenticated USING (true);

-- Anon users can read events (public listing)
CREATE POLICY events_anon_read ON public.events
  FOR SELECT TO anon USING (true);

-- Staff can create events
CREATE POLICY events_staff_insert ON public.events
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());

-- Staff can update events
CREATE POLICY events_staff_update ON public.events
  FOR UPDATE TO authenticated USING (public.is_staff());

-- Staff can delete events
CREATE POLICY events_staff_delete ON public.events
  FOR DELETE TO authenticated USING (public.is_staff());


-- ── MEMBERS TABLE ──

-- Staff can read all members
CREATE POLICY members_staff_read ON public.members
  FOR SELECT TO authenticated USING (public.is_staff());

-- Users can read own member record
CREATE POLICY members_own_read ON public.members
  FOR SELECT TO authenticated USING (created_by = auth.email());

-- Staff can create members
CREATE POLICY members_staff_insert ON public.members
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());

-- Staff can update members (including role changes)
CREATE POLICY members_staff_update ON public.members
  FOR UPDATE TO authenticated USING (public.is_staff());

-- Staff can delete members
CREATE POLICY members_staff_delete ON public.members
  FOR DELETE TO authenticated USING (public.is_staff());


-- ── RSVPS ──

-- Authenticated can create RSVPs
CREATE POLICY rsvps_auth_insert ON public.rsvps
  FOR INSERT TO authenticated WITH CHECK (true);

-- Users can read own RSVPs
CREATE POLICY rsvps_own_read ON public.rsvps
  FOR SELECT TO authenticated USING (user_email = auth.email());

-- Users can update own RSVPs
CREATE POLICY rsvps_own_update ON public.rsvps
  FOR UPDATE TO authenticated USING (user_email = auth.email());

-- Staff can do everything with RSVPs
CREATE POLICY rsvps_staff_all ON public.rsvps
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());


-- ── EVENT CHECK-INS (staff + volunteers) ──

CREATE POLICY check_ins_staff_all ON public.event_check_ins
  FOR ALL TO authenticated
  USING (public.get_user_role() IN ('admin','manager','volunteer'))
  WITH CHECK (public.get_user_role() IN ('admin','manager','volunteer'));


-- ── STAFF-MANAGED OPERATIONAL TABLES ──

-- Comps
CREATE POLICY comps_staff_all ON public.comps
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Guest entries
CREATE POLICY guest_entries_staff_all ON public.guest_entries
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Event checklist tasks
CREATE POLICY checklist_staff_all ON public.event_checklist_tasks
  FOR ALL TO authenticated
  USING (public.get_user_role() IN ('admin','manager','volunteer'))
  WITH CHECK (public.get_user_role() IN ('admin','manager','volunteer'));

-- Volunteers
CREATE POLICY volunteers_staff_all ON public.volunteers
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Volunteer assignments
CREATE POLICY vol_assignments_staff_all ON public.volunteer_assignments
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Volunteer shifts
CREATE POLICY vol_shifts_staff_all ON public.volunteer_shifts
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Vendor check-ins
CREATE POLICY vendor_check_ins_staff_all ON public.vendor_check_ins
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());


-- ── PUBLIC-READABLE TABLES (authenticated read, staff write) ──

-- Venues
CREATE POLICY venues_auth_read ON public.venues
  FOR SELECT TO authenticated USING (true);
CREATE POLICY venues_anon_read ON public.venues
  FOR SELECT TO anon USING (true);
CREATE POLICY venues_staff_write ON public.venues
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY venues_staff_update ON public.venues
  FOR UPDATE TO authenticated USING (public.is_staff());
CREATE POLICY venues_staff_delete ON public.venues
  FOR DELETE TO authenticated USING (public.is_staff());

-- Vendors
CREATE POLICY vendors_auth_read ON public.vendors
  FOR SELECT TO authenticated USING (true);
CREATE POLICY vendors_anon_read ON public.vendors
  FOR SELECT TO anon USING (true);
CREATE POLICY vendors_staff_write ON public.vendors
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY vendors_staff_update ON public.vendors
  FOR UPDATE TO authenticated USING (public.is_staff());
CREATE POLICY vendors_staff_delete ON public.vendors
  FOR DELETE TO authenticated USING (public.is_staff());

-- Volunteer roles (public read for signup pages)
CREATE POLICY vol_roles_auth_read ON public.volunteer_roles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY vol_roles_anon_read ON public.volunteer_roles
  FOR SELECT TO anon USING (true);
CREATE POLICY vol_roles_staff_write ON public.volunteer_roles
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY vol_roles_staff_update ON public.volunteer_roles
  FOR UPDATE TO authenticated USING (public.is_staff());

-- Articles
CREATE POLICY articles_auth_read ON public.articles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY articles_anon_read ON public.articles
  FOR SELECT TO anon USING (true);
CREATE POLICY articles_staff_write ON public.articles
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY articles_staff_update ON public.articles
  FOR UPDATE TO authenticated USING (public.is_staff());
CREATE POLICY articles_staff_delete ON public.articles
  FOR DELETE TO authenticated USING (public.is_staff());

-- Videos
CREATE POLICY videos_auth_read ON public.videos
  FOR SELECT TO authenticated USING (true);
CREATE POLICY videos_anon_read ON public.videos
  FOR SELECT TO anon USING (true);
CREATE POLICY videos_staff_write ON public.videos
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY videos_staff_update ON public.videos
  FOR UPDATE TO authenticated USING (public.is_staff());

-- Products
CREATE POLICY products_auth_read ON public.products
  FOR SELECT TO authenticated USING (true);
CREATE POLICY products_anon_read ON public.products
  FOR SELECT TO anon USING (true);
CREATE POLICY products_staff_write ON public.products
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY products_staff_update ON public.products
  FOR UPDATE TO authenticated USING (public.is_staff());

-- Subscription plans
CREATE POLICY plans_auth_read ON public.subscription_plans
  FOR SELECT TO authenticated USING (true);
CREATE POLICY plans_anon_read ON public.subscription_plans
  FOR SELECT TO anon USING (true);
CREATE POLICY plans_staff_write ON public.subscription_plans
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY plans_staff_update ON public.subscription_plans
  FOR UPDATE TO authenticated USING (public.is_staff());

-- App settings
CREATE POLICY settings_auth_read ON public.app_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY settings_anon_read ON public.app_settings
  FOR SELECT TO anon USING (true);
CREATE POLICY settings_staff_write ON public.app_settings
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY settings_staff_update ON public.app_settings
  FOR UPDATE TO authenticated USING (public.is_staff());

-- Media files
CREATE POLICY media_auth_read ON public.media_files
  FOR SELECT TO authenticated USING (true);
CREATE POLICY media_staff_write ON public.media_files
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY media_staff_update ON public.media_files
  FOR UPDATE TO authenticated USING (public.is_staff());
CREATE POLICY media_staff_delete ON public.media_files
  FOR DELETE TO authenticated USING (public.is_staff());

-- Gallery photos
CREATE POLICY gallery_auth_read ON public.gallery_photos
  FOR SELECT TO authenticated USING (true);
CREATE POLICY gallery_anon_read ON public.gallery_photos
  FOR SELECT TO anon USING (true);
CREATE POLICY gallery_own_write ON public.gallery_photos
  FOR INSERT TO authenticated WITH CHECK (true);

-- Chat messages: all authenticated can read + create
CREATE POLICY chat_auth_read ON public.chat_messages
  FOR SELECT TO authenticated USING (true);
CREATE POLICY chat_auth_insert ON public.chat_messages
  FOR INSERT TO authenticated WITH CHECK (true);


-- ── USER-OWNED DATA TABLES ──

-- Notifications: own data only
CREATE POLICY notifications_own ON public.notifications
  FOR SELECT TO authenticated USING (user_email = auth.email());
CREATE POLICY notifications_own_update ON public.notifications
  FOR UPDATE TO authenticated USING (user_email = auth.email());
CREATE POLICY notifications_staff_insert ON public.notifications
  FOR INSERT TO authenticated WITH CHECK (public.is_staff());

-- Orders: own read, staff full
CREATE POLICY orders_own_read ON public.orders
  FOR SELECT TO authenticated USING (user_email = auth.email());
CREATE POLICY orders_staff_all ON public.orders
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY orders_auth_insert ON public.orders
  FOR INSERT TO authenticated WITH CHECK (user_email = auth.email());

-- Subscriptions: own read, staff full
CREATE POLICY subs_own_read ON public.subscriptions
  FOR SELECT TO authenticated USING (user_email = auth.email());
CREATE POLICY subs_staff_all ON public.subscriptions
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Addresses: own data
CREATE POLICY addresses_own ON public.addresses
  FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());

-- Payment methods: own data
CREATE POLICY payments_own ON public.payment_methods
  FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());

-- Cart items: own data
CREATE POLICY cart_own ON public.cart_items
  FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());

-- Profile updates: own data
CREATE POLICY profile_updates_own ON public.profile_updates
  FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());


-- ============================================================
-- 9. PUSH TOKENS TABLE (if not created by migration 004)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.push_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  token TEXT NOT NULL,
  platform TEXT CHECK (platform IN ('ios', 'android')),
  device_name TEXT,
  active BOOLEAN DEFAULT true,
  created_date TIMESTAMPTZ DEFAULT now(),
  updated_date TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

-- Users can manage their own push tokens
DROP POLICY IF EXISTS push_tokens_own ON public.push_tokens;
CREATE POLICY push_tokens_own ON public.push_tokens
  FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());

-- Admin full access
DROP POLICY IF EXISTS push_tokens_admin ON public.push_tokens;
CREATE POLICY push_tokens_admin ON public.push_tokens
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_push_tokens_email ON public.push_tokens(user_email);
CREATE INDEX IF NOT EXISTS idx_push_tokens_token ON public.push_tokens(token);


-- ============================================================
-- 10. NOTIFICATION PREFERENCES TABLE (if not created by migration 004)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL UNIQUE,
  email_enabled BOOLEAN DEFAULT true,
  push_enabled BOOLEAN DEFAULT true,
  in_app_enabled BOOLEAN DEFAULT true,
  events_enabled BOOLEAN DEFAULT true,
  rsvp_enabled BOOLEAN DEFAULT true,
  membership_enabled BOOLEAN DEFAULT true,
  community_enabled BOOLEAN DEFAULT true,
  volunteer_enabled BOOLEAN DEFAULT true,
  system_enabled BOOLEAN DEFAULT true,
  quiet_start TEXT,
  quiet_end TEXT,
  created_date TIMESTAMPTZ DEFAULT now(),
  updated_date TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notif_prefs_own ON public.notification_preferences;
CREATE POLICY notif_prefs_own ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_email = auth.email()) WITH CHECK (user_email = auth.email());

DROP POLICY IF EXISTS notif_prefs_admin ON public.notification_preferences;
CREATE POLICY notif_prefs_admin ON public.notification_preferences
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_notif_prefs_email ON public.notification_preferences(user_email);


-- ============================================================
-- 11. NOTIFICATION TEMPLATES TABLE (if not created by migration 004)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT CHECK (type IN ('event','rsvp','membership','community','volunteer','system','message')),
  channels TEXT[] DEFAULT ARRAY['push','in_app'],
  action_url TEXT,
  active BOOLEAN DEFAULT true,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT now(),
  updated_date TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notif_templates_read ON public.notification_templates;
CREATE POLICY notif_templates_read ON public.notification_templates
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS notif_templates_admin ON public.notification_templates;
CREATE POLICY notif_templates_admin ON public.notification_templates
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


-- ============================================================
-- 12. MESSAGE THREADS TABLE (if not created by migration 002)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.message_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  type TEXT CHECK (type IN ('dm','group','channel')),
  color TEXT,
  icon TEXT,
  size TEXT CHECK (size IN ('sm','md','lg')),
  members JSONB DEFAULT '[]',
  member_emails TEXT[],
  last_message TEXT,
  last_message_at TIMESTAMPTZ,
  last_message_by TEXT,
  unread_count INTEGER DEFAULT 0,
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT now(),
  updated_date TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.message_threads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS threads_auth_read ON public.message_threads;
CREATE POLICY threads_auth_read ON public.message_threads
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS threads_auth_insert ON public.message_threads;
CREATE POLICY threads_auth_insert ON public.message_threads
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS threads_admin ON public.message_threads;
CREATE POLICY threads_admin ON public.message_threads
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


-- ============================================================
-- 13. ADDITIONAL INDEXES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_events_featured ON public.events(is_featured) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS idx_events_venue_id ON public.events(venue_id);
CREATE INDEX IF NOT EXISTS idx_members_email ON public.members(email);
CREATE INDEX IF NOT EXISTS idx_members_role ON public.members(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);


-- ============================================================
-- 14. STORAGE BUCKET (idempotent)
-- ============================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('uploads', 'uploads', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_auth_upload ON storage.objects;
CREATE POLICY storage_auth_upload ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'uploads');

DROP POLICY IF EXISTS storage_public_read ON storage.objects;
CREATE POLICY storage_public_read ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'uploads');

DROP POLICY IF EXISTS storage_staff_delete ON storage.objects;
CREATE POLICY storage_staff_delete ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'uploads' AND public.is_staff());
