-- Comprehensive sign-in tracking: every door entry written to this table
-- regardless of type (member, volunteer, comp, walk-in, Eventbrite, etc.)
CREATE TABLE IF NOT EXISTS sign_ins (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id            UUID        REFERENCES events(id) ON DELETE SET NULL,
  member_id           UUID        REFERENCES members(id) ON DELETE SET NULL,
  name                TEXT        NOT NULL,
  email               TEXT,
  sign_in_type        TEXT        NOT NULL,  -- member | member_guest | volunteer | comp | eventbrite | walk_in
  source              TEXT        NOT NULL,  -- manual | eventbrite | humanitix | qr_scan | staff | mobile_app
  checked_in_at       TIMESTAMPTZ DEFAULT now(),
  checked_in_by       UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  notes               TEXT,
  guest_of_member_id  UUID        REFERENCES members(id) ON DELETE SET NULL,
  created_at          TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE sign_ins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sign_ins_select" ON sign_ins
  FOR SELECT USING (true);

CREATE POLICY "sign_ins_insert" ON sign_ins
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "sign_ins_delete" ON sign_ins
  FOR DELETE USING (auth.uid() = checked_in_by);

CREATE INDEX IF NOT EXISTS idx_sign_ins_event      ON sign_ins (event_id, checked_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_sign_ins_email      ON sign_ins (email);
CREATE INDEX IF NOT EXISTS idx_sign_ins_type_time  ON sign_ins (sign_in_type, checked_in_at DESC);
CREATE INDEX IF NOT EXISTS idx_sign_ins_member     ON sign_ins (member_id);
CREATE INDEX IF NOT EXISTS idx_sign_ins_time       ON sign_ins (checked_in_at DESC);
