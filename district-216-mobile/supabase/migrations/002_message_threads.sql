-- ============================================================
-- MESSAGE THREADS (circle-based conversations)
-- ============================================================
CREATE TABLE IF NOT EXISTS message_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'group' CHECK (type IN ('dm', 'group', 'channel')),
  color text DEFAULT '#727CFF',
  icon text DEFAULT 'chatbubbles',
  size text DEFAULT 'md' CHECK (size IN ('sm', 'md', 'lg')),
  members jsonb DEFAULT '[]'::jsonb,      -- [{email, name, avatar_url}]
  member_emails text[] DEFAULT '{}',       -- flat array for query filtering
  last_message text,
  last_message_at timestamptz,
  last_message_by text,
  unread_count int DEFAULT 0,
  created_by text,
  created_date timestamptz DEFAULT now(),
  updated_date timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_message_threads_member_emails ON message_threads USING GIN (member_emails);
CREATE INDEX IF NOT EXISTS idx_message_threads_type ON message_threads (type);
CREATE INDEX IF NOT EXISTS idx_message_threads_last_message ON message_threads (last_message_at DESC);

-- Add thread_id to chat_messages
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS thread_id uuid REFERENCES message_threads(id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_id ON chat_messages (thread_id);

-- Seed default channel threads
INSERT INTO message_threads (name, type, color, icon, size, member_emails)
VALUES
  ('General', 'channel', '#727CFF', 'chatbubbles', 'lg', '{}'),
  ('Events', 'channel', '#3b82f6', 'calendar', 'md', '{}'),
  ('Research', 'channel', '#22c55e', 'flask', 'md', '{}'),
  ('Integration', 'channel', '#a855f7', 'leaf', 'md', '{}'),
  ('Meetups', 'channel', '#f97316', 'people', 'md', '{}')
ON CONFLICT DO NOTHING;

-- RLS policies
ALTER TABLE message_threads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view channel threads" ON message_threads
  FOR SELECT USING (type = 'channel');

CREATE POLICY "Members can view their threads" ON message_threads
  FOR SELECT USING (
    auth.jwt() ->> 'email' = ANY(member_emails)
  );

CREATE POLICY "Authenticated users can create threads" ON message_threads
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Thread members can update" ON message_threads
  FOR UPDATE USING (
    auth.jwt() ->> 'email' = ANY(member_emails)
    OR type = 'channel'
  );
