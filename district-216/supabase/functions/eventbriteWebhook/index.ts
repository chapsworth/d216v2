import { createClient } from 'npm:@supabase/supabase-js@2';
import { createClientFromRequest } from '../_shared/base44-compat.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  const startedAt = Date.now();
  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const logSyncRun = async (args: Record<string, unknown>) => {
    try { await adminClient.rpc('log_sync_run', args); } catch (e) { console.error('log_sync_run failed:', e); }
  };
  let action: string | undefined;
  try {
    const payload = await req.json();
    const base44 = createClientFromRequest(req);

    // Eventbrite webhook payload structure
    const { config, api_url } = payload;

    if (!api_url) {
      return Response.json({ error: 'Invalid webhook payload' }, { status: 400 });
    }

    // Fetch the actual data from the API URL
    const apiKey = Deno.env.get('EVENTBRITE_API_KEY');
    if (!apiKey) {
      return Response.json({ error: 'Eventbrite API key not configured' }, { status: 500 });
    }

    const response = await fetch(api_url, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });

    if (!response.ok) {
      throw new Error(`Eventbrite API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    // Handle different webhook actions
    action = config.action; // order.placed, attendee.updated, event.updated, etc.

    if (action === 'order.placed' || action === 'attendee.updated') {
      const attendees = data.attendees || [data];
      
      for (const attendee of attendees) {
        const profile = attendee.profile;
        const email = profile?.email;
        if (!email) continue;

        const name = `${profile.first_name || ''} ${profile.last_name || ''}`.trim();
        const eventbriteEventId = attendee.event_id;
        
        // Find the corresponding event
        const events = await base44.asServiceRole.entities.Event.filter({ 
          eventbrite_id: eventbriteEventId 
        });

        if (!events || events.length === 0) {
          console.log(`Event not found for Eventbrite ID: ${eventbriteEventId}`);
          continue;
        }

        const event = events[0];

        // Extract full attendee data
        const cancelledOrRefunded = attendee.cancelled || attendee.refunded || false;
        const orderId = attendee.order_id || '';
        const attendeeId = attendee.id || '';
        const barcode = attendee.barcodes?.[0]?.barcode || '';
        const status = cancelledOrRefunded ? 'not_going' : 'going';

        // Check if RSVP already exists
        const existingRsvps = await base44.asServiceRole.entities.RSVP.filter({ 
          event_id: event.id,
          user_email: email
        });

        const rsvpData: any = {
          event_id: event.id,
          user_email: email,
          user_name: name || email,
          status,
          guest_count: 0,
          check_in_code: barcode || `EB-${attendeeId}`,
          pin: orderId ? orderId.toString().slice(-5) : Math.floor(10000 + Math.random() * 90000).toString(),
          source: 'eventbrite',
        };

        if (existingRsvps && existingRsvps.length > 0) {
          await base44.asServiceRole.entities.RSVP.update(existingRsvps[0].id, rsvpData);
        } else {
          await base44.asServiceRole.entities.RSVP.create(rsvpData);
          
          // Send confirmation notification
          await base44.asServiceRole.entities.Notification.create({
            user_email: email,
            title: "Ticket Confirmed",
            message: `Your ticket for ${event.title} has been confirmed. Check-in PIN: ${rsvpData.pin}`,
            type: "event",
            action_url: `/events`
          });

          // Send confirmation email (skip synthetic addresses).
          if (email && !email.endsWith('@d216.local') && !email.startsWith('guest+') && !email.startsWith('comp+')) {
            try {
              await base44.functions.invoke('send-email', {
                type: 'rsvp_confirmation',
                data: {
                  recipient_email: email,
                  user_name: name || email,
                  event_title: event.title,
                  event_date: event.date,
                  event_location: event.location,
                  check_in_code: rsvpData.check_in_code,
                  pin: rsvpData.pin,
                  source: 'eventbrite',
                },
              });
            } catch (e) {
              console.warn('Eventbrite confirmation email failed', e);
            }
          }
        }

        // Update event's last sync time
        await base44.asServiceRole.entities.Event.update(event.id, {
          eventbrite_last_sync: new Date().toISOString()
        });
      }
    } else if (action === 'event.updated' || action === 'event.created' || action === 'event.published') {
      // Sync event metadata when event itself is updated in Eventbrite
      const eventbriteEventId = data.id;
      if (!eventbriteEventId) {
        return Response.json({ success: true, message: 'No event ID in payload' });
      }

      // Fetch full event details with expansions
      const eventResp = await fetch(
        `https://www.eventbriteapi.com/v3/events/${eventbriteEventId}/?expand=venue,ticket_classes`,
        { headers: { 'Authorization': `Bearer ${apiKey}` } }
      );

      if (eventResp.ok) {
        const eb = await eventResp.json();

        const events = await base44.asServiceRole.entities.Event.filter({ eventbrite_id: eventbriteEventId });
        if (events.length > 0) {
          const venue = eb.venue;
          const addr = venue?.address || {};
          const fullAddress = [addr.address_1, addr.address_2, addr.city, addr.region, addr.postal_code]
            .filter(Boolean).join(', ');

          const ticketClasses = eb.ticket_classes || [];
          const paidTickets = ticketClasses.filter((t: any) => !t.free && t.cost);
          const lowestPrice = paidTickets.length > 0
            ? Math.min(...paidTickets.map((t: any) => parseFloat(t.cost?.major_value || '0')))
            : 0;
          const totalCapacity = ticketClasses.reduce((sum: number, t: any) => sum + (t.quantity_total || 0), 0);

          const update: any = {
            eventbrite_last_sync: new Date().toISOString(),
          };
          if (eb.name?.text) update.title = eb.name.text;
          if (eb.description?.text) update.description = eb.description.text;
          if (eb.start?.local) update.date = eb.start.local;
          if (eb.end?.local) update.end_date = eb.end.local;
          if (venue?.name) update.venue = venue.name;
          if (fullAddress) update.location = fullAddress;
          if (eb.logo?.url) update.image_url = eb.logo.url;
          if (eb.url) update.eventbrite_url = eb.url;
          if (totalCapacity > 0) update.capacity = totalCapacity;
          if (lowestPrice > 0) update.ticket_price = lowestPrice;

          await base44.asServiceRole.entities.Event.update(events[0].id, update);
        }
      }
    }

    await logSyncRun({
      p_source: 'eventbrite',
      p_status: 'success',
      p_trigger: 'webhook',
      p_duration_ms: Date.now() - startedAt,
      p_details: { action },
    });
    return Response.json({ 
      success: true,
      action,
      processed: true
    });

  } catch (error) {
    console.error('Eventbrite webhook error:', error);
    await logSyncRun({
      p_source: 'eventbrite',
      p_status: 'failure',
      p_trigger: 'webhook',
      p_duration_ms: Date.now() - startedAt,
      p_error: String(error?.message || error),
      p_details: { action },
    });
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});