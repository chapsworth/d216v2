-- District 216 — Notification Triggers
-- Run this in Supabase SQL Editor AFTER the schema
-- Creates automatic notifications for key user actions
-- ============================================================

-- 1. Notify user when their RSVP is created
CREATE OR REPLACE FUNCTION notify_on_rsvp()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
  VALUES (
    NEW.user_email,
    'RSVP Confirmed',
    'Your RSVP has been confirmed. Your check-in PIN is: ' || COALESCE(NEW.pin, 'N/A'),
    'rsvp',
    '/Events',
    NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_rsvp
  AFTER INSERT ON public.rsvps
  FOR EACH ROW EXECUTE FUNCTION notify_on_rsvp();

-- 2. Notify user when their subscription is created
CREATE OR REPLACE FUNCTION notify_on_subscription()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
  VALUES (
    NEW.user_email,
    'Welcome to District 216!',
    'Your ' || COALESCE(NEW.membership_tier, 'membership') || ' membership is now active. Explore events, connect with the community, and enjoy your benefits.',
    'membership',
    '/Profile',
    NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_subscription
  AFTER INSERT ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION notify_on_subscription();

-- 3. Notify user when their subscription status changes
CREATE OR REPLACE FUNCTION notify_on_subscription_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status AND NEW.status != OLD.status THEN
    INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
    VALUES (
      NEW.user_email,
      'Subscription Updated',
      'Your subscription status has changed to: ' || NEW.status,
      'membership',
      '/Profile',
      NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_subscription_change
  AFTER UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION notify_on_subscription_change();

-- 4. Notify user when they are checked in to an event
CREATE OR REPLACE FUNCTION notify_on_checkin()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
  VALUES (
    NEW.user_email,
    'Checked In!',
    'You have been checked in. Enjoy the event!',
    'event',
    '/Events',
    NEW.id::text
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_checkin
  AFTER INSERT ON public.event_check_ins
  FOR EACH ROW EXECUTE FUNCTION notify_on_checkin();

-- 5. Notify volunteer when assigned to an event
CREATE OR REPLACE FUNCTION notify_on_volunteer_assignment()
RETURNS TRIGGER AS $$
DECLARE
  v_email TEXT;
  v_event_title TEXT;
BEGIN
  -- Get volunteer email directly from the assignment
  v_email := NEW.volunteer_email;
  -- Get event title
  SELECT title INTO v_event_title FROM public.events WHERE id::text = NEW.event_id;

  IF v_email IS NOT NULL THEN
    INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
    VALUES (
      v_email,
      'Volunteer Assignment',
      'You have been assigned to volunteer at: ' || COALESCE(v_event_title, 'an upcoming event'),
      'task',
      '/Events',
      NEW.id::text
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_volunteer_assignment
  AFTER INSERT ON public.volunteer_assignments
  FOR EACH ROW EXECUTE FUNCTION notify_on_volunteer_assignment();

-- 6. System notification for new events (notify all active subscribers)
CREATE OR REPLACE FUNCTION notify_on_new_event()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_email, title, message, type, action_url, related_id)
  SELECT
    s.user_email,
    'New Event: ' || NEW.title,
    COALESCE(LEFT(NEW.description, 120), 'Check out this new event!'),
    'event',
    '/Events',
    NEW.id::text
  FROM public.subscriptions s
  WHERE s.status = 'active'
  GROUP BY s.user_email;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_notify_new_event
  AFTER INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION notify_on_new_event();
