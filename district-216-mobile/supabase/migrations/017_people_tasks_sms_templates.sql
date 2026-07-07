-- ============================================================
-- 017: People tasks + SMS templates
-- ============================================================

-- Add missing columns to volunteer_assignments for task-style assignments
ALTER TABLE volunteer_assignments
  ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES members(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS member_name text,
  ADD COLUMN IF NOT EXISTS event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS notes text;

-- SMS Templates table
CREATE TABLE IF NOT EXISTS sms_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text DEFAULT 'general',
  template_text text NOT NULL,
  created_date timestamptz DEFAULT now()
);

ALTER TABLE sms_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can manage sms_templates" ON sms_templates
  FOR ALL USING (true);

-- Seed default SMS templates
INSERT INTO sms_templates (name, category, template_text) VALUES
  ('Event Tonight', 'event', 'Hey! Just a reminder — we have an event tonight. Doors open at 9. Hope to see you there! 🎶'),
  ('Volunteer Reminder', 'volunteer', 'Hi, just checking in — you''re on the schedule for tonight. Please confirm you''ll be there. Let us know if anything changes!'),
  ('Member Check-In', 'checkin', 'Your name is on the list tonight! Come check in at the door and enjoy the event.'),
  ('VIP Guest', 'vip', 'You''re on the VIP list for tonight''s event. Head straight to the front and let the door staff know your name.'),
  ('Late Arrival', 'general', 'Hey! The event is going on right now. Come through when you''re ready — doors are still open.'),
  ('Thank You', 'followup', 'Thanks for coming out last night! It was great to see you. Stay tuned for what''s coming up next 🙌')
ON CONFLICT DO NOTHING;
