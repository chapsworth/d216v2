// Scheduled per-event sync for Eventbrite + Humanitix attendees.
// Runs on a cron (e.g. every 15 min). Picks up events in the next 30 days
// (and the last 24h) that have a ticket integration linked, then invokes
// sync-eventbrite / sync-humanitix per event_id so we never hit the
// 150s CPU limit on org-wide attendee pulls.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  // No auth required: this function only refreshes already-public event metadata
  // and per-event ticket data we already store. Idempotent, safe to call from
  // pg_cron (no header) or admin UI (service-role JWT). Function is deployed
  // with --no-verify-jwt for that reason.

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });

  // Refresh metadata across the board first (cheap, < 5s).
  await Promise.allSettled([
    admin.functions.invoke('sync-eventbrite', { body: { events_only: true } }),
    admin.functions.invoke('sync-humanitix', { body: { events_only: true } }),
  ]);

  // Fetch upcoming linked events (last 24h to next 30d).
  const cutoffPast = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const cutoffFuture = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: events, error } = await admin
    .from('events')
    .select('id, title, eventbrite_id, humanitix_id, date')
    .or('eventbrite_id.not.is.null,humanitix_id.not.is.null')
    .gte('date', cutoffPast)
    .lte('date', cutoffFuture)
    .order('date', { ascending: true })
    .limit(50);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  const results: any[] = [];
  for (const ev of events || []) {
    if (ev.eventbrite_id) {
      const r = await admin.functions.invoke('sync-eventbrite', {
        body: { event_id: ev.id, _system: true },
      });
      results.push({ event_id: ev.id, title: ev.title, platform: 'eventbrite', ok: !r.error, error: r.error?.message });
    }
    if (ev.humanitix_id) {
      const r = await admin.functions.invoke('sync-humanitix', {
        body: { event_id: ev.id, _system: true },
      });
      results.push({ event_id: ev.id, title: ev.title, platform: 'humanitix', ok: !r.error, error: r.error?.message });
    }
  }

  // Log the run for the IntegrationHealth widget.
  const okCount = results.filter((r: any) => r.ok).length;
  const failCount = results.length - okCount;
  await admin.from('sync_logs').insert({
    source: 'tickets',
    trigger: 'cron',
    status: failCount === 0 ? 'success' : 'failure',
    started_at: new Date().toISOString(),
    finished_at: new Date().toISOString(),
    records_seen: events?.length || 0,
    records_updated: okCount,
    records_failed: failCount,
    details: { results },
  });

  return Response.json({
    success: true,
    events_processed: events?.length || 0,
    results,
  });
});
