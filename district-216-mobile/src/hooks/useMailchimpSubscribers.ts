import { useAppSetting } from './useAppSetting';

/**
 * Subscriber count for the "Subscribers" dashboard metric.
 *
 * There's no live MailChimp API wired up yet (no API key / audience ID
 * stored anywhere in this project), so — same pattern as other
 * `app_settings`-backed metrics — this reads a manually-maintained count
 * from `app_settings.mailchimp_subscriber_count`. Swap this hook's body
 * for a real `mailchimp-subscribers` Edge Function call once API creds
 * are wired up; call sites don't need to change.
 */
export function useMailchimpSubscribers() {
  const { data, isLoading } = useAppSetting('mailchimp_subscriber_count');
  const count = data != null ? parseInt(String(data), 10) || 0 : 0;
  return { count, isLoading };
}
