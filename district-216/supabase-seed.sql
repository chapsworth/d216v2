-- District 216 — Seed Data
-- Run this in Supabase SQL Editor AFTER the schema has been created
-- ============================================================

-- 1. Subscription Plans (4 tiers from district216.com)
-- ────────────────────────────────────────────────────

INSERT INTO public.subscription_plans (tier_id, name, description, monthly_price, yearly_price, features, is_active, is_popular, sort_order) VALUES
(
  'online',
  'Online Members',
  'Online Community & Curriculum with the added benefit of discount codes to all District216 Events.',
  19.99,
  199.00,
  '["Access to D216 Online Community", "District House Events (25% Off)", "Marquee Events (50% Off)", "Guest Tickets for Marquee Events (50% Off)", "Access to Online Curriculum", "Concierge Service Discount"]'::jsonb,
  true,
  false,
  1
),
(
  'tdh',
  'TDH Members',
  'Select evenings at The District House, 50% off Marquee Events, and access the online community & curriculum.',
  64.99,
  649.00,
  '["Access to The District House (3 Events / Month)", "Guest Tickets to The District House (6 / Year)", "Marquee Events (50% Off)", "Guest Tickets for Marquee Events (50% Off)", "Access to Online Curriculum", "Concierge Service Discount"]'::jsonb,
  true,
  true,
  2
),
(
  'marquee',
  'Marquee Members',
  'All Marquee Events, all evenings at The District House, co-create an evening, and access the online curriculum.',
  140.00,
  1499.00,
  '["Priority Attendance of Marquee Events", "Guest Tickets to Marquee Events (4 / Year)", "Unlimited Access to The District House", "Guest Tickets to The District House (8 / Year)", "Sponsorship Discount (10%)", "Access to Online Curriculum", "Concierge Service Discount"]'::jsonb,
  true,
  false,
  3
),
(
  'business',
  'Business Members',
  'Access to all Marquee Events, evenings at The District House, co-create an evening, bring guests and be promoted!',
  299.00,
  2999.00,
  '["Priority Attendance of Marquee Events (+3 Representatives)", "Guest Tickets to Marquee Events (4 / Year)", "Unlimited Access to The District House (+3 Representatives)", "Guest Tickets to The District House (12 / Year)", "Co-Created Evening (1 / Year)", "Featured Journal, Newsletter & Social Media Posts", "Sponsorship Discount (30%)", "Access to Online Curriculum", "Concierge Service Discount"]'::jsonb,
  true,
  false,
  4
);


-- 2. Venue
-- ────────

INSERT INTO public.venues (name, address, capacity, description, amenities) VALUES
(
  'The District House',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  80,
  'The primary D216 venue for weekly Wednesday night events — interviews, roundtables, workshops, screenings, panels, and experiences.',
  '["Stage", "Projector & Screen", "Sound System", "Gallery Lighting", "Conference Room", "Kitchen", "Outdoor Patio", "Security Cameras"]'::jsonb
);


-- 3. Upcoming Events (from district216.com as of March 2026)
-- ──────────────────────────────────────────────────────────

INSERT INTO public.events (title, description, event_type, category, date, location, venue, capacity, is_tonight_list, membership_required) VALUES
(
  'The District House with Bill Edmonds',
  'An evening at The District House featuring Bill Edmonds. Join us for conversation, connection, and community.',
  'district_house',
  'interview',
  '2026-03-11T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  80,
  true,
  false
),
(
  'The District House: Interactive Workshop - "Zendo Stereo Music Journey"',
  'An immersive interactive workshop featuring the Zendo Stereo Music Journey experience. Explore sound healing, consciousness expansion, and collective vibes.',
  'district_house',
  'workshop',
  '2026-03-18T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  80,
  false,
  false
),
(
  'The District House: Conscious Connections Roundtable',
  'A facilitated roundtable discussion on conscious connections, psychedelic integration, and community building.',
  'district_house',
  'roundtable',
  '2026-03-25T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  80,
  false,
  false
),
(
  'The District House with Zach Leary',
  'An evening with Zach Leary — author, podcaster, and son of Timothy Leary. Exploring legacy, consciousness, and the future of psychedelics.',
  'district_house',
  'interview',
  '2026-04-01T17:00:00-07:00',
  '216 E. Gutierrez Street, Santa Barbara, CA 93101',
  'The District House',
  80,
  false,
  false
),
(
  'Addiction & Psychedelics — Marquee Event',
  'A District216 Marquee Event exploring the intersection of addiction treatment and psychedelic medicine. Featuring expert panels, keynote speakers, and community dialogue.',
  'marquee',
  'panel',
  '2026-05-09T17:00:00-07:00',
  'Santa Barbara, CA',
  'TBD',
  300,
  false,
  false
);


-- 4. Volunteer Roles (standard D216 roles)
-- ────────────────────────────────────────

INSERT INTO public.volunteer_roles (name, description, positions_needed) VALUES
('Door / Check-In',       'Manage the door, check in guests from Tonight''s List, verify membership status.',  2),
('Setup / Teardown',      'Arrange furniture, set up AV equipment, and restore the space after events.',       3),
('Bar / Beverage',        'Manage drinks, coolers, and beverage service throughout the evening.',              2),
('Food / Kitchen',        'Prepare and serve food, manage kitchen area, wash dishes.',                         2),
('AV / Tech',             'Operate projector, screen, sound system, cameras, and gallery lighting.',           1),
('Photography / Video',   'Capture photos and video content during events.',                                   1),
('Guest Experience',      'Welcome guests, facilitate introductions, ensure great vibes.',                     2),
('Security',              'Monitor venue safety, manage capacity, handle any issues.',                         1);


-- 5. Default Event Checklist Tasks (End of Event)
-- ───────────────────────────────────────────────

-- These will be cloned per event; for now we insert as templates with a placeholder event_id
-- Staff will create event-specific tasks from the StaffChecklist page

INSERT INTO public.app_settings (setting_key, setting_value, description) VALUES
('default_checklist_tasks', 
 '["Pause Cameras", "Put Away Cameras", "Put Away Chairs", "Move Furniture Back", "Clean Up Food", "Clean Up Conference Room Table", "Put Away Drinks & Coolers", "Wash Dishes & Wipe Counters", "Turn off Gallery Lighting", "Turn off Projector & Screen", "Turn off Lights", "Lock Up"]',
 'Default end-of-event checklist tasks that get cloned for each new event'
);


-- 6. App Settings
-- ──────────────

INSERT INTO public.app_settings (setting_key, setting_value, description) VALUES
('eventbrite_discount_code', 'D216Online100!', 'Online member 100% comp discount code for Eventbrite (legacy)'),
('eventbrite_online_discount_code', 'D216GUESTS50', 'Online-tier member 50% Eventbrite discount code (used by mobile door QR)'),
('online_membership_discount_code', 'D216Online100!', 'Online membership comp 100% discount code'),
('venue_address', '216 E. Gutierrez Street, Santa Barbara, CA 93101', 'Primary venue address'),
('venue_phone', '(805) 380-5216', 'Primary venue phone number'),
('member_guest_allowance_tdh', '6', 'Annual guest allowance for TDH members'),
('member_guest_allowance_marquee', '8', 'Annual guest allowance for Marquee members'),
('member_guest_allowance_business', '12', 'Annual guest allowance for Business members'),
('tdh_discount_percent', '25', 'TDH member discount on District House events'),
('online_tdh_discount_percent', '25', 'Online member discount on District House events'),
('marquee_discount_percent', '50', 'Online/TDH member discount on Marquee events');
