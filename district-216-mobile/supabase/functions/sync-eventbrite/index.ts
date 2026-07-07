// supabase/functions/sync-eventbrite/index.ts
// Syncs Eventbrite attendees → rsvps table for a specific event
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function generatePin(): string {
  return String(Math.floor(10000 + Math.random() * 90000));
}

function generateCheckInCode(): string {
  return 'EB-' + Math.random().toString(36).substring(2, 10).toUpperCase();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const body = await req.json().catch(() => ({}));
    const EB_TOKEN = Deno.env.get('EVENTBRITE_API_KEY') || '';
    const EB_ORG_ID = Deno.env.get('EVENTBRITE_ORGANIZATION_ID') || '';

    if (!EB_TOKEN) {
      return new Response(
        JSON.stringify({ error: 'EVENTBRITE_API_KEY not configured. Set it in Supabase secrets.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // If no event_id provided, sync ALL events that have an eventbrite_id
    let events: any[] = [];
    let eventsImported = 0;

    if (body.event_id) {
      const { data: event, error: eventErr } = await supabase
        .from('events')
        .select('*')
        .eq('id', body.event_id)
        .single();
      if (eventErr || !event) {
        return new Response(JSON.stringify({ error: 'Event not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      events = [event];
    } else {
      // Always re-fetch upcoming events from Eventbrite so we pick up new
      // events AND refresh metadata (image/venue/capacity/price) on existing rows.
      // Skip the lookup of existing rows — the auto-import branch handles
      // both insert and update via eventbrite_id lookup.
      events = [];

      // If no linked events exist AND we have an org ID, import events from Eventbrite.
      // `status=live,started` already excludes ended/completed events, so we won't
      // backfill years of historical data on every run.
      // Always re-fetch upcoming events when no event_id is supplied — this also
      // refreshes mutable fields (image, venue, capacity, ticket price) on
      // existing rows.
      if (EB_ORG_ID) {
        const orgResp = await fetch(
          `https://www.eventbriteapi.com/v3/organizations/${EB_ORG_ID}/events/?status=live,started&order_by=start_asc&expand=venue,ticket_classes,logo`,
          { headers: { Authorization: `Bearer ${EB_TOKEN}` } },
        );
        if (orgResp.ok) {
          const orgBody = await orgResp.json();
          const ebEvents = orgBody.events || [];
          for (const ebe of ebEvents) {
            const title = ebe.name?.text || ebe.name?.html || 'Untitled';
            const { data: existing } = await supabase
              .from('events')
              .select('id')
              .eq('eventbrite_id', ebe.id)
              .maybeSingle();
            // Extract richer fields from expansions
            const v = ebe.venue || {};
            const addr = v.address || {};
            const tcs = (ebe.ticket_classes || []) as any[];
            const paidClass = tcs.find((t: any) => !t.free) || tcs[0];
            const priceMajor = paidClass?.cost?.major_value
              ? Number(paidClass.cost.major_value)
              : null;
            const totalQty = tcs.reduce(
              (s: number, t: any) => s + (Number(t.quantity_total) || 0),
              0,
            );
            const eventPayload: Record<string, unknown> = {
              title,
              description: ebe.description?.text || ebe.summary || '',
              date: ebe.start?.utc || ebe.start?.local || new Date().toISOString(),
              end_date: ebe.end?.utc || ebe.end?.local || null,
              image_url: ebe.logo?.original?.url || ebe.logo?.url || null,
              eventbrite_id: ebe.id,
              eventbrite_url: ebe.url || null,
              venue: v.name || null,
              location: addr.localized_address_display || null,
              latitude: v.latitude ? Number(v.latitude) : null,
              longitude: v.longitude ? Number(v.longitude) : null,
              capacity: Number(ebe.capacity) || totalQty || null,
              ticket_price: priceMajor,
              ticket_url: ebe.url || null,
              organizer: ebe.organizer?.name || 'District216',
            };
            if (!existing) {
              const { data: inserted, error: insErr } = await supabase
                .from('events')
                .insert(eventPayload)
                .select()
                .single();
              if (insErr) console.error('eb insert err', insErr.message, 'for', title);
              if (inserted) { events.push(inserted); eventsImported++; }
            } else {
              // Refresh existing row's mutable fields (image, venue, price, capacity)
              const { data: updated } = await supabase
                .from('events')
                .update(eventPayload)
                .eq('id', existing.id)
                .select()
                .single();
              if (updated) events.push(updated);
            }
          }
        }
      }
    }

    if (events.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: EB_ORG_ID
            ? 'No events found on Eventbrite for this organization'
            : 'No events with Eventbrite IDs found. Set EVENTBRITE_ORGANIZATION_ID to auto-import.',
          synced: 0,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalSynced = 0;

    // Fast metadata-refresh mode — skip the slow attendee fetch.
    if (body.events_only) {
      return new Response(
        JSON.stringify({ success: true, events_processed: events.length, events_imported: eventsImported, mode: 'events_only' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    for (const event of events) {
      if (!event.eventbrite_id) continue;

      // Fetch attendees from Eventbrite
      let allAttendees: any[] = [];
      let continuation: string | null = null;
      do {
        const url = `https://www.eventbriteapi.com/v3/events/${event.eventbrite_id}/attendees/?token=${EB_TOKEN}${continuation ? `&continuation=${continuation}` : ''}`;
        const resp = await fetch(url);
        if (!resp.ok) break;
        const respBody = await resp.json();
        allAttendees = allAttendees.concat(respBody.attendees || []);
        continuation = respBody.pagination?.has_more_items ? respBody.pagination.continuation : null;
      } while (continuation);

      for (const att of allAttendees) {
        const email = att.profile?.email?.toLowerCase();
        if (!email) continue;
        const name =
          att.profile?.name ||
          `${att.profile?.first_name || ''} ${att.profile?.last_name || ''}`.trim() ||
          email;
        const phone = att.profile?.cell_phone || att.profile?.phone || null;
        const ticketType = att.ticket_class_name || null;
        const amount = att.costs?.gross?.major_value
          ? Number(att.costs.gross.major_value)
          : null;
        const barcode = (att.barcodes && att.barcodes[0]?.barcode) || null;
        const externalId = att.order_id ? String(att.order_id) : att.id ? String(att.id) : null;

        const { data: existing } = await supabase
          .from('rsvps')
          .select('id')
          .eq('event_id', event.id)
          .eq('user_email', email)
          .maybeSingle();

        const updatePatch: Record<string, unknown> = {
          user_name: name,
          status: att.cancelled || att.refunded ? 'cancelled' : 'going',
          phone,
          ticket_type: ticketType,
          amount_paid: amount,
          external_id: externalId,
          barcode,
        };

        if (existing) {
          await supabase.from('rsvps').update(updatePatch).eq('id', existing.id);
          totalUpdated++;
        } else {
          await supabase.from('rsvps').insert({
            event_id: event.id,
            user_email: email,
            source: 'eventbrite',
            check_in_code: generateCheckInCode(),
            pin: generatePin(),
            rsvp_date: att.created || new Date().toISOString(),
            ...updatePatch,
          });
          totalCreated++;
        }
      }

      // Update event's last_sync
      await supabase
        .from('events')
        .update({ eventbrite_last_sync: new Date().toISOString() })
        .eq('id', event.id);

      totalSynced += allAttendees.length;
    }

    return new Response(
      JSON.stringify({ success: true, events_processed: events.length, events_imported: eventsImported, synced: totalSynced, created: totalCreated, updated: totalUpdated }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
