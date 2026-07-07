-- SMS templates for bulk messaging to members/volunteers

CREATE TABLE public.sms_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  category TEXT CHECK (category IN ('event_reminder', 'volunteer_assignment', 'check_in', 'general', 'custom')),
  template_text TEXT NOT NULL,
  placeholder_text TEXT, -- e.g., "Hi {name}, event starts at {time}"
  created_by TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW(),
  updated_date TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER sms_templates_updated BEFORE UPDATE ON public.sms_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_date();

-- Pre-populate with common templates
INSERT INTO public.sms_templates (name, category, template_text, placeholder_text) VALUES
('Event Reminder', 'event_reminder', 
 'Hi {name}, reminder: {event_name} is on {event_date} at {event_time}. See you there!',
 'Hi [name], reminder: [event_name] is on [event_date] at [event_time]. See you there!'),

('Volunteer Assignment', 'volunteer_assignment',
 'Hi {name}, we\'d like you to volunteer for {event_name} on {date} at {time}. Can you make it?',
 'Hi [name], we\'d like you to volunteer for [event_name] on [date] at [time]. Can you make it?'),

('Check-In Reminder', 'check_in',
 'Hi {name}, we\'re checking in for {event_name}. See you at the entrance!',
 'Hi [name], we\'re checking in for [event_name]. See you at the entrance!'),

('General Message', 'general',
 'Hi {name}, {message}',
 'Hi [name], [message]');

-- SMS message log for audit trail
CREATE TABLE public.sms_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_phone TEXT NOT NULL,
  recipient_member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
  message_text TEXT NOT NULL,
  template_id UUID REFERENCES public.sms_templates(id) ON DELETE SET NULL,
  status TEXT CHECK (status IN ('pending', 'sent', 'failed', 'bounced')),
  sent_by TEXT,
  sent_date TIMESTAMPTZ DEFAULT NOW(),
  error_message TEXT,
  created_date TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_sms_logs_phone ON public.sms_logs(recipient_phone);
CREATE INDEX idx_sms_logs_member ON public.sms_logs(recipient_member_id);
CREATE INDEX idx_sms_logs_date ON public.sms_logs(sent_date);
