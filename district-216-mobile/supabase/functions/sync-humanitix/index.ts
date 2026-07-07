// supabase/functions/sync-humanitix/index.ts
// Syncs Humanitix orders → rsvps table for a specific event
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
  return 'HX-' + Math.random().toString(36).substring(2, 10).toUpperCase();
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const body = await req.json().catch(() => ({}));
    const HX_KEY = Deno.env.get('HUMANITIX_API_KEY') || '';

    if (!HX_KEY) {
      return new Response(
        JSON.stringify({ error: 'HUMANITIX_API_KEY not configured. Set it in Supabase secrets.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // If no event_id provided, sync ALL events that have a humanitix_id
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
      // Always re-fetch from Humanitix so we pick up new events AND refresh
      // metadata (image/venue/capacity/price) on existing rows.
      events = [];

      // Humanitix /v1/events requires `page` query param; iterate pages.
      {
        const hxEvents: any[] = [];
        for (let page = 1; page <= 10; page++) {
          const orgResp = await fetch(
            `https://api.humanitix.com/v1/events?page=${page}&pageSize=50`,
            { headers: { 'x-api-key': HX_KEY } },
          );
          if (!orgResp.ok) break;
          const orgBody = await orgResp.json();
          const batch = orgBody.events || orgBody.data || [];
          if (batch.length === 0) break;
          hxEvents.push(...batch);
          if (batch.length < 50) break;
        }
        {
          for (const hxe of hxEvents) {
            const title = hxe.name || hxe.title || 'Untitled';
            const hxId = hxe.id || hxe._id;
            if (!hxId) continue;
            const { data: existing } = await supabase
              .from('events')
              .select('id')
              .eq('humanitix_id', String(hxId))
              .maybeSingle();
            const banner = hxe.bannerImage && typeof hxe.bannerImage === 'object'
              ? hxe.bannerImage.url
              : (hxe.bannerImage || hxe.image_url || null);
            const loc = hxe.eventLocation || {};
            const venue = loc.venueName || loc.venue || null;
            const address = loc.address || null;
            const latLng = Array.isArray(loc.latLng) ? loc.latLng : null;
            const hxUrl = hxe.url || (hxe.slug ? `https://events.humanitix.com/${hxe.slug}` : null);
            // Pick the lowest paid price across ticket types as the displayed price.
            const tts = (hxe.ticketTypes || []) as any[];
            const paidPrices = tts
              .map((t: any) => Number(t.price))
              .filter((p: number) => !isNaN(p) && p > 0);
            const minPrice = paidPrices.length ? Math.min(...paidPrices) : null;
            const totalQty = tts.reduce(
              (s: number, t: any) => s + (Number(t.quantity) || 0),
              0,
            );
            const eventPayload: Record<string, unknown> = {
              title,
              description: hxe.description || hxe.sharingDescription || '',
              date: hxe.startDate || hxe.start_date || new Date().toISOString(),
              end_date: hxe.endDate || hxe.end_date || null,
              image_url: banner,
              humanitix_id: String(hxId),
              humanitix_url: hxUrl,
              venue: venue,
              location: address,
              latitude: latLng ? latLng[0] : null,
              longitude: latLng ? latLng[1] : null,
              capacity: Number(hxe.totalCapacity) || totalQty || null,
              ticket_price: minPrice,
              ticket_url: hxUrl,
              organizer: 'District216',
            };
            if (!existing) {
              const { data: inserted, error: insErr } = await supabase
                .from('events')
                .insert(eventPayload)
                .select()
                .single();
              if (insErr) console.error('hx insert err', insErr.message, 'for', title);
              if (inserted) { events.push(inserted); eventsImported++; }
            } else {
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
        JSON.stringify({ success: true, message: 'No events found on Humanitix. Check your API key.', synced: 0 }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    let totalCreated = 0;
    let totalUpdated = 0;
    let totalSynced = 0;

    if (body.events_only) {
      return new Response(
        JSON.stringify({ success: true, events_processed: events.length, events_imported: eventsImported, mode: 'events_only' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    for (const event of events) {
      if (!event.humanitix_id) continue;

      // Fetch orders from Humanitix (page param required)
      const resp = await fetch(
        `https://api.humanitix.com/v1/events/${event.humanitix_id}/orders?page=1&pageSize=100`,
        { headers: { 'x-api-key': HX_KEY } },
      );

      let orders: any[] = [];
      if (resp.ok) {
        const respBody = await resp.json();
        orders = respBody.orders || respBody.data || [];
      }

      for (const order of orders) {
        const tickets = order.tickets || order.items || [order];
        for (const ticket of tickets) {
          const email =
            (ticket.email || ticket.buyer_email || order.email || order.buyer?.email || '')
              .toLowerCase();
          if (!email) continue;

          const name =
            ticket.name ||
            ticket.buyer_name ||
            [order.firstName, order.lastName].filter(Boolean).join(' ') ||
            `${order.buyer?.first_name || ''} ${order.buyer?.last_name || ''}`.trim() ||
            email;
          const phone = order.mobile || order.phone || ticket.mobile || ticket.phone || null;
          const ticketType = ticket.ticketTypeName || ticket.ticket_type || ticket.name || null;
          const totals = order.totals || order.purchaseTotals || {};
          const amount = typeof totals.total === 'number' ? totals.total : null;
          const externalId = order._id || order.id || order.orderName || null;
          const barcode = ticket._id || ticket.barcode || null;
          const cancelled = order.status === 'cancelled' || order.status === 'refunded';

          const { data: existing } = await supabase
            .from('rsvps')
            .select('id')
            .eq('event_id', event.id)
            .eq('user_email', email)
            .maybeSingle();

          const updatePatch: Record<string, unknown> = {
            user_name: name,
            status: cancelled ? 'cancelled' : 'going',
            phone,
            ticket_type: ticketType,
            amount_paid: amount,
            external_id: externalId ? String(externalId) : null,
            barcode: barcode ? String(barcode) : null,
          };

          if (existing) {
            await supabase.from('rsvps').update(updatePatch).eq('id', existing.id);
            totalUpdated++;
          } else {
            await supabase.from('rsvps').insert({
              event_id: event.id,
              user_email: email,
              source: 'humanitix',
              check_in_code: generateCheckInCode(),
              pin: generatePin(),
              rsvp_date: order.completedAt || order.createdAt || order.created_at || new Date().toISOString(),
              ...updatePatch,
            });
            totalCreated++;
          }
        }
      }

      await supabase
        .from('events')
        .update({ humanitix_last_sync: new Date().toISOString() })
        .eq('id', event.id);

      totalSynced += orders.length;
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
