import { useEffect, useRef } from 'react';
import { supabase } from '@/api/supabaseClient';

/**
 * Triggers a background sync of all integration platforms
 * once per session when an admin or manager logs in.
 */
export function useAutoSync(user) {
  const hasSynced = useRef(false);

  useEffect(() => {
    if (hasSynced.current) return;
    if (!user || !['admin', 'manager'].includes(user.role)) return;

    hasSynced.current = true;

    // Fire-and-forget — don't block the UI
    (async () => {
      try {
        console.log('[AutoSync] Triggering background sync for', user.email);

        const syncFunctions = [
          { name: 'WordPress',  fn: 'sync-wordpress' },
          { name: 'Circle.so',  fn: 'sync-circle' },
          { name: 'Eventbrite', fn: 'sync-eventbrite' },
          { name: 'Humanitix',  fn: 'sync-humanitix' },
        ];

        const results = await Promise.allSettled(
          syncFunctions.map(s => supabase.functions.invoke(s.fn, { body: {} }))
        );

        results.forEach((r, i) => {
          const name = syncFunctions[i].name;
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
