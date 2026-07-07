import { useEffect, useRef } from 'react';
import { supabase } from '../api/supabase';

/**
 * Triggers a background sync of WordPress members and Circle.so
 * once per session when an admin or manager logs in.
 */
export function useAutoSync(user: any | null) {
  const hasSynced = useRef(false);

  useEffect(() => {
    if (hasSynced.current) return;
    if (!user || !['admin', 'manager'].includes(user.role)) return;

    hasSynced.current = true;

    (async () => {
      try {
        console.log('[AutoSync] Triggering background sync for', user.email);

        const results = await Promise.allSettled([
          supabase.functions.invoke('sync-wordpress', { body: {} }),
          supabase.functions.invoke('sync-circle', { body: {} }),
        ]);

        results.forEach((r, i) => {
          const name = ['WordPress', 'Circle.so'][i];
          if (r.status === 'fulfilled' && !r.value.error) {
            console.log(`[AutoSync] ${name} sync complete:`, r.value.data);
          } else {
            const err = r.status === 'rejected' ? r.reason : r.value.error;
            console.warn(`[AutoSync] ${name} sync failed (non-blocking):`, err);
          }
        });
      } catch (err) {
        console.warn('[AutoSync] Background sync error (non-blocking):', err);
      }
    })();
  }, [user]);
}
