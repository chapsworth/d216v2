import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";

/**
 * Finds "tonight's event":
 * 1. Event explicitly flagged is_tonight_list = true (only if today or future)
 * 2. Otherwise, the closest upcoming event by date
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

      // 2. Auto-detect: closest upcoming event (today or future)
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

      const { data: upcomingEvents } = await supabase
        .from('events')
        .select('*')
        .gte('date', todayStr)
        .order('date', { ascending: true })
        .limit(1);

      if (upcomingEvents && upcomingEvents.length > 0) return upcomingEvents[0];

      return null;
    },
    enabled: !!user,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
