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

  const startedAt = Date.now();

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
    await admin.rpc('log_sync_run', {
      p_source: 'cron-tickets',
      p_status: 'failure',
      p_trigger: 'cron',
      p_duration_ms: Date.now() - startedAt,
      p_error: error.message,
    }).then(() => {}, () => {});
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
        const r = await admin.functions.invoke('syncHumanitix', {
          body: { event_id: ev.id, _system: true },
          headers,
        });
        results.push({ event_id: ev.id, platform: 'humanitix', ok: !r.error, error: r.error?.message });
      } catch (e) {
        results.push({ event_id: ev.id, platform: 'humanitix', ok: false, error: String(e) });
      }
    }
  }

  const failedCount = results.filter((r) => !r.ok).length;
  const okCount = results.length - failedCount;
  const status =
    results.length === 0 ? 'success'
      : failedCount === 0 ? 'success'
      : okCount === 0 ? 'failure'
      : 'partial';

  await admin.rpc('log_sync_run', {
    p_source: 'cron-tickets',
    p_status: status,
    p_trigger: 'cron',
    p_duration_ms: Date.now() - startedAt,
    p_records_seen: events?.length || 0,
    p_records_updated: okCount,
    p_records_failed: failedCount,
    p_error: failedCount > 0 ? results.filter((r) => !r.ok).slice(0, 3).map((r) => `${r.platform}/${r.event_id}: ${r.error}`).join('; ') : null,
    p_details: { results: results.slice(0, 50) },
  }).then(() => {}, (err) => console.error('log_sync_run failed:', err));

  return Response.json({
    success: true,
    events_processed: events?.length || 0,
    results,
  });
});
