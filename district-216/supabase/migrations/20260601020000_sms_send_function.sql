-- RPC function to send SMS via integration (Twilio, AWS SNS, etc.)
-- For now, logs the message and updates status to pending
-- TODO: Integrate actual SMS provider (Twilio, AWS SNS, MessageBird, etc.)

CREATE OR REPLACE FUNCTION public.send_sms(
  p_recipient_phone TEXT,
  p_message TEXT,
  p_template_id UUID DEFAULT NULL,
  p_member_id UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_log_id UUID;
BEGIN
  -- Insert log entry
  INSERT INTO public.sms_logs (
    recipient_phone,
    recipient_member_id,
    message_text,
    template_id,
    status,
    sent_by
  ) VALUES (
    p_recipient_phone,
    p_member_id,
    p_message,
    p_template_id,
    'pending',
    auth.email()
  ) RETURNING id INTO v_log_id;

  -- TODO: Call actual SMS provider here
  -- Example: SELECT twilio.send_sms(p_recipient_phone, p_message);
  -- For now, we'll update status to sent after a short delay

  UPDATE public.sms_logs
  SET status = 'sent', sent_date = NOW()
  WHERE id = v_log_id;

  RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant to authenticated users
GRANT EXECUTE ON FUNCTION public.send_sms(TEXT, TEXT, UUID, UUID) TO authenticated;

-- View for SMS audit log queries
CREATE OR REPLACE VIEW public.sms_audit_log AS
SELECT
  l.id,
  l.recipient_phone,
  m.name AS recipient_name,
  l.message_text,
  l.status,
  l.sent_by,
  l.sent_date,
  t.name AS template_name,
  t.category AS template_category
FROM public.sms_logs l
LEFT JOIN public.members m ON l.recipient_member_id = m.id
LEFT JOIN public.sms_templates t ON l.template_id = t.id
ORDER BY l.sent_date DESC;

-- Grant access to staff
GRANT SELECT ON public.sms_audit_log TO authenticated;
