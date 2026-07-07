// Scheduled backstop sync for Eventbrite + Humanitix.
// Runs on a cron (e.g. every 15 minutes) and re-syncs every upcoming linked
// event so missed webhooks never leave staff blind. Webhooks remain the
// primary near-real-time path; this is a safety net.

import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  // Allow either Supabase scheduled invocation (no auth header from cron)
  // or admin-triggered manual run.
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (cronSecret) {
    const provided = req.headers.get('x-cron-secret');
    if (provided !== cronSecret) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });

  // Fetch upcoming or recently-past events with a ticket integration linked
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: events, error } = await admin
    .from('events')
    .select('id, title, eventbrite_id, humanitix_id, date')
    .or('eventbrite_id.not.is.null,humanitix_id.not.is.null')
    .gte('date', cutoff)
    .limit(100);

  if (error) {
    console.error('Failed to load events for scheduled sync:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }

  const results: Array<{ event_id: string; platform: string; ok: boolean; error?: string }> = [];

  const cronHeader = Deno.env.get('CRON_SECRET');
  const headers: Record<string, string> = cronHeader ? { 'x-cron-secret': cronHeader } : {};

  for (const ev of events || []) {
    if (ev.eventbrite_id) {
      try {
        const r = await admin.functions.invoke('sync-eventbrite', {
          body: { event_id: ev.id, _system: true },
          headers,
        });
        results.push({ event_id: ev.id, platform: 'eventbrite', ok: !r.error, error: r.error?.message });
      } catch (e) {
        results.push({ event_id: ev.id, platform: 'eventbrite', ok: false, error: String(e) });
      }
    }
    if (ev.humanitix_id) {
      try {
        const r = await admin.functions.invoke('sync-humanitix', {
          body: { event_id: ev.id, _system: true },
          headers,
        });
        results.push({ event_id: ev.id, platform: 'humanitix', ok: !r.error, error: r.error?.message });
      } catch (e) {
        results.push({ event_id: ev.id, platform: 'humanitix', ok: false, error: String(e) });
      }
    }
  }

  return Response.json({
    success: true,
    events_processed: events?.length || 0,
    results,
  });
});
