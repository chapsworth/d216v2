import { useQuery } from '@tanstack/react-query';
import { supabase } from '../api/supabase';

/**
 * Reads a single value from `app_settings` keyed by setting_key.
 * Cached for 5 minutes — settings change rarely.
 */
export function useAppSetting(key: string) {
  return useQuery({
    queryKey: ['app-setting', key],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', key)
        .limit(1);
      if (error) throw error;
      return data?.[0]?.setting_value ?? null;
    },
    staleTime: 5 * 60 * 1000,
  });
}
