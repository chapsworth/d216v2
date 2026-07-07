-- 016_eventbrite_online_discount_code.sql
-- Seeds the app_settings row used by the mobile Door QR feature.
-- Online-tier members need a 50% Eventbrite discount; all higher tiers get in free.
-- Replace the placeholder value with the real code configured in Eventbrite.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.app_settings WHERE setting_key = 'eventbrite_online_discount_code'
  ) THEN
    INSERT INTO public.app_settings (setting_key, setting_value, description)
    VALUES (
      'eventbrite_online_discount_code',
      'D216GUESTS50',
      'Online-tier member 50% Eventbrite discount code (used by mobile door QR)'
    );
  END IF;
END $$;
