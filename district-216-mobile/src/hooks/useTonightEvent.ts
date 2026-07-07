import { useQuery } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';

/**
 * Finds "tonight's event":
 * 1. Event explicitly flagged is_tonight_list = true
 * 2. Otherwise, any event happening today (by calendar date, local time)
 *    — so events always appear in Check-In Station on the day they occur
 */
export function useTonightEvent() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['tonight-event'],
    queryFn: async () => {
      // 1. Explicitly flagged event (only if today or future)
      const { data: flagged } = await supabase
        .from('events')
        .select('*')
        .eq('is_tonight_list', true)
        .limit(1);
      if (flagged && flagged.length > 0) {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (new Date(flagged[0].date) >= startOfToday) return flagged[0];
      }

      // 2. Auto-detect: any event on today's calendar date (local time)
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      const fmt = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const todayStr = fmt(now);
      const tomorrowStr = fmt(tomorrow);

      const { data: todayEvents } = await supabase
        .from('events')
        .select('*')
        .gte('date', todayStr)
        .lt('date', tomorrowStr)
        .order('date', { ascending: true });

      if (todayEvents && todayEvents.length > 0) return todayEvents[0];

      return null;
    },
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
