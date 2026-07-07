-- Staff messaging: simple channel-based chat for internal team communication
CREATE TABLE IF NOT EXISTS staff_messages (
  id          UUID         DEFAULT gen_random_uuid() PRIMARY KEY,
  channel     TEXT         NOT NULL DEFAULT 'general',
  sender_id   UUID         REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_name TEXT         NOT NULL,
  content     TEXT         NOT NULL,
  created_at  TIMESTAMPTZ  DEFAULT NOW()
);

ALTER TABLE staff_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "staff_messages_select" ON staff_messages
  FOR SELECT USING (true);

CREATE POLICY "staff_messages_insert" ON staff_messages
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "staff_messages_delete_own" ON staff_messages
  FOR DELETE USING (auth.uid() = sender_id);

-- Index for channel + time queries
CREATE INDEX IF NOT EXISTS idx_staff_messages_channel_time ON staff_messages (channel, created_at DESC);
