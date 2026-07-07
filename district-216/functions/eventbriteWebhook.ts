import { createClientFromRequest } from './_shared/base44-compat.ts';

// Constant-time string comparison to avoid timing-attack leakage of
// shared-secret tokens.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (req) => {
  try {
    // Eventbrite does not sign webhooks; the standard hardening pattern is to
    // (a) require a shared secret token presented by Eventbrite (configured in
    // the webhook URL or a custom header) and (b) validate the api_url points
    // at eventbriteapi.com so the function only fetches data from Eventbrite.
    const expectedSecret = Deno.env.get('EVENTBRITE_WEBHOOK_TOKEN');
    if (expectedSecret) {
      const url = new URL(req.url);
      const provided =
        url.searchParams.get('token') ||
        req.headers.get('x-eventbrite-token') ||
        '';
      if (!safeEqual(provided, expectedSecret)) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const payload = await req.json();
    const base44 = createClientFromRequest(req);

    // Eventbrite webhook payload structure
    const { config, api_url } = payload;

    if (!api_url) {
      return Response.json({ error: 'Invalid webhook payload' }, { status: 400 });
    }

    // Defence-in-depth: only ever fetch from Eventbrite's API host.
    try {
      const parsed = new URL(api_url);
      if (parsed.hostname !== 'www.eventbriteapi.com' && parsed.hostname !== 'eventbriteapi.com') {
        return Response.json({ error: 'Invalid api_url host' }, { status: 400 });
      }
    } catch {
      return Response.json({ error: 'Malformed api_url' }, { status: 400 });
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
    const action = config.action; // order.placed, attendee.updated, event.updated, etc.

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
        const isCheckedIn = attendee.checked_in || false;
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
          eventbrite_attendee_id: attendeeId,
          eventbrite_check_in_source: isCheckedIn ? 'eventbrite_app' : 'app',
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
    } else if (action === 'attendee.checked_in') {
      // Handle check-in events from the Eventbrite app/door scanner
      // Sync back to D216 so we know they were checked in on EB side
      const attendee = data;
      const eventbriteEventId = attendee.event_id;
      const eventbriteAttendeeId = attendee.id;
      const email = attendee.profile?.email;

      if (!eventbriteEventId || !email || !eventbriteAttendeeId) {
        return Response.json({
          success: true,
          message: 'Insufficient data in webhook payload',
        });
      }

      // Find the event
      const events = await base44.asServiceRole.entities.Event.filter({
        eventbrite_id: eventbriteEventId,
      });

      if (!events?.length) {
        console.log(`Event not found for Eventbrite ID: ${eventbriteEventId}`);
        return Response.json({ success: true, message: 'Event not found' });
      }

      const event = events[0];

      // Find the RSVP
      const rsvps = await base44.asServiceRole.entities.RSVP.filter({
        event_id: event.id,
        user_email: email,
      });

      if (!rsvps?.length) {
        console.log(`RSVP not found for ${email} at event ${event.id}`);
        return Response.json({ success: true, message: 'RSVP not found' });
      }

      const rsvp = rsvps[0];

      // Update RSVP to record this check-in came from Eventbrite
      await base44.asServiceRole.entities.RSVP.update(rsvp.id, {
        eventbrite_attendee_id: eventbriteAttendeeId,
        eventbrite_checked_in: new Date().toISOString(),
        eventbrite_check_in_source: 'eventbrite_app', // Check-in came from EB's system
      });

      // Also create a local event_check_in record so D216's analytics and counts reflect it
      try {
        await base44.asServiceRole.entities.EventCheckIn.create({
          event_id: event.id,
          user_email: email,
          user_name: attendee.profile?.name || `${attendee.profile?.first_name || ''} ${attendee.profile?.last_name || ''}`.trim() || email,
          check_in_time: new Date().toISOString(),
          check_in_method: 'eventbrite_app',
          notes: 'Check-in synced from Eventbrite',
        });
      } catch (createError) {
        console.warn('Could not create event_check_in record:', createError);
        // Non-fatal; RSVP update succeeded
      }
    }

    return Response.json({
      success: true,
      action,
      processed: true
    });

  } catch (error) {
    console.error('Eventbrite webhook error:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});