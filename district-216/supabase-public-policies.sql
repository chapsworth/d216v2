-- District 216 — Public Read Policies
-- Run this in Supabase SQL Editor
-- Allows unauthenticated (anon) users to read public-facing data
-- ============================================================

-- Events should be visible to everyone (not just logged-in users)
CREATE POLICY anon_read_events ON public.events
  FOR SELECT TO anon USING (true);

-- Subscription plans should be visible to everyone (memberships page)
CREATE POLICY anon_read_plans ON public.subscription_plans
  FOR SELECT TO anon USING (true);

-- Venues should be visible to everyone
CREATE POLICY anon_read_venues ON public.venues
  FOR SELECT TO anon USING (true);

-- Articles should be visible to everyone (journal page)
CREATE POLICY anon_read_articles ON public.articles
  FOR SELECT TO anon USING (true);

-- Videos should be visible to everyone
CREATE POLICY anon_read_videos ON public.videos
  FOR SELECT TO anon USING (true);

-- App settings should be readable (used for hero background, discount codes, etc.)
CREATE POLICY anon_read_settings ON public.app_settings
  FOR SELECT TO anon USING (true);

-- Vendors should be visible to everyone (marketplace)
CREATE POLICY anon_read_vendors ON public.vendors
  FOR SELECT TO anon USING (true);

-- Products should be visible to everyone (shop)
CREATE POLICY anon_read_products ON public.products
  FOR SELECT TO anon USING (true);

-- Volunteer roles should be visible (for volunteer signup pages)
CREATE POLICY anon_read_volunteer_roles ON public.volunteer_roles
  FOR SELECT TO anon USING (true);
