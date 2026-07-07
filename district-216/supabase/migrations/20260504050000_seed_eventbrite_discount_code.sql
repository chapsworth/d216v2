-- Seed the Eventbrite online-member discount code so the mobile app's
-- EventbriteDoorQRs section renders both QR codes (regular + discount) on
-- every event without per-event configuration.
--
-- Mobile reads this via useAppSetting('eventbrite_online_discount_code').
-- The web app uses the same code via the trigger added in
-- 20260504040000_eventbrite_discount_url_autofill.sql. Keep them in sync
-- if you ever rotate the code.

-- `app_settings.setting_key` has no unique constraint on this database, so
-- we do an idempotent INSERT-IF-NOT-EXISTS instead of ON CONFLICT.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.app_settings WHERE setting_key = 'eventbrite_online_discount_code'
  ) THEN
    INSERT INTO public.app_settings (setting_key, setting_value, description)
    VALUES (
      'eventbrite_online_discount_code',
      'D216GUESTS50',
      'Eventbrite promo code applied to the member 50% off ticket QR'
    );
  ELSE
    UPDATE public.app_settings
       SET setting_value = 'D216GUESTS50'
     WHERE setting_key = 'eventbrite_online_discount_code'
       AND COALESCE(setting_value, '') <> 'D216GUESTS50';
  END IF;
END $$;
