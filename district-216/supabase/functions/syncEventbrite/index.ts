import { createClientFromRequest, fetchWithRetry } from '../_shared/base44-compat.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Allow scheduled/system caller via shared cron secret OR service-role key
    const cronSecret = Deno.env.get('CRON_SECRET');
    const providedCron = req.headers.get('x-cron-secret');
    const providedAuth = req.headers.get('Authorization') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const isSystemCall =
      (cronSecret && providedCron === cronSecret) ||
      (serviceRoleKey && providedAuth === `Bearer ${serviceRoleKey}`);

    const { event_id, mode, barcode } = await req.json();

    if (!isSystemCall) {
      const user = await base44.auth.me();
      // Door scanner (lookup_barcode) is also used by managers/volunteers.
      // Full sync remains admin-only.
      const allowedRoles = mode === 'lookup_barcode'
        ? ['admin', 'manager', 'volunteer']
        : ['admin'];
      if (!user || !allowedRoles.includes(user.role)) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    if (!event_id) {
      return Response.json({ error: 'event_id is required' }, { status: 400 });
    }

    const apiKey = Deno.env.get('EVENTBRITE_API_KEY');

    if (!apiKey) {
      return Response.json({ 
        error: 'Eventbrite credentials not configured',
        message: 'Please set EVENTBRITE_API_KEY in settings'
      }, { status: 400 });
    }

    // ─────────────────────────────────────────────────────────────
    // MODE: lookup_barcode — single-attendee on-demand lookup.
    // Used by the mobile scanner to resolve an Eventbrite ticket
    // barcode at scan time (no webhook required). Creates an rsvps
    // row if one doesn't already exist, returns rsvp_id to caller.
    // ─────────────────────────────────────────────────────────────
    if (mode === 'lookup_barcode') {
      if (!barcode) {
        return Response.json({ error: 'barcode is required for lookup_barcode mode' }, { status: 400 });
      }

      const events = await base44.asServiceRole.entities.Event.filter({ id: event_id });
      if (!events?.length) {
        return Response.json({ error: 'Event not found' }, { status: 404 });
      }
      const event = events[0];
      const ebId = event.eventbrite_id || event.eventbrite_event_id;
      if (!ebId) {
        return Response.json({ error: 'Event has no eventbrite_id linked' }, { status: 400 });
      }

      const trimmed = String(barcode).trim();
      let foundAttendee: any = null;
      let page = 1;
      const maxPages = 20;
      while (page <= maxPages && !foundAttendee) {
        const res = await fetchWithRetry(
          `https://www.eventbriteapi.com/v3/events/${ebId}/attendees/?page=${page}`,
          { headers: { 'Authorization': `Bearer ${apiKey}` } }
        );
        if (!res.ok) break;
        const data = await res.json();
        const attendees = data.attendees || [];
        foundAttendee = attendees.find((a: any) =>
          (a.barcodes || []).some((b: any) => String(b.barcode).trim() === trimmed)
        );
        if (foundAttendee) break;
        if (!data.pagination?.has_more_items) break;
        page++;
      }

      if (!foundAttendee) {
        return Response.json({ found: false, message: 'Barcode not found on this event' }, { status: 404 });
      }

      const profile = foundAttendee.profile || {};
      const name = profile.name || `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Guest';
      const email = profile.email || '';
      const ticketClass = foundAttendee.ticket_class_name || '';
      const status = (foundAttendee.status || '').toLowerCase();
      const isCancelled = status === 'cancelled' || status === 'refunded' || foundAttendee.cancelled || foundAttendee.refunded;

      if (isCancelled) {
        return Response.json({
          found: true, cancelled: true,
          attendee: { name, email, ticket_class: ticketClass, status },
        });
      }

      // Upsert rsvps row keyed by check_in_code so future scans are instant
      const existing = await base44.asServiceRole.entities.RSVP.filter({
        event_id: event.id, check_in_code: trimmed,
      });

      let rsvpId: string;
      if (existing?.length) {
        rsvpId = existing[0].id;
      } else {
        const created = await base44.asServiceRole.entities.RSVP.create({
          event_id: event.id,
          user_email: email,
          user_name: name,
          status: 'going',
          guest_count: 0,
          check_in_code: trimmed,
          source: 'eventbrite',
          eventbrite_attendee_id: foundAttendee.id,
          eventbrite_check_in_source: foundAttendee.checked_in ? 'eventbrite_app' : 'app',
        });
        rsvpId = created.id;
      }

      return Response.json({
        found: true,
        cancelled: false,
        attendee: { name, email, ticket_class: ticketClass, status },
        rsvp_id: rsvpId,
      });
    }

    // Get the event to find eventbrite_id
    const event = await base44.asServiceRole.entities.Event.filter({ id: event_id });
    
    if (!event || event.length === 0) {
      return Response.json({ error: 'Event not found' }, { status: 404 });
    }

    const eventData = event[0];
    let eventbriteId = eventData.eventbrite_id || eventData.eventbrite_event_id;

    // ── Auto-discover: if no eventbrite_id, search the org's events by title/date ──
    if (!eventbriteId) {
      const orgId = Deno.env.get('EVENTBRITE_ORGANIZATION_ID');
      if (!orgId) {
        return Response.json({
          error: 'No Eventbrite ID on event and EVENTBRITE_ORGANIZATION_ID not configured',
          message: 'Set eventbrite_id on the event or configure EVENTBRITE_ORGANIZATION_ID',
        }, { status: 400 });
      }

      const orgRes = await fetchWithRetry(
        `https://www.eventbriteapi.com/v3/organizations/${orgId}/events/?status=live,started,ended&order_by=start_desc&expand=venue`,
        { headers: { 'Authorization': `Bearer ${apiKey}` } }
      );
      if (!orgRes.ok) throw new Error('Failed to fetch Eventbrite org events');
      const orgData = await orgRes.json();
      const orgEvents = orgData.events || [];

      // Match by title similarity or date
      const normalize = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const eventTitle = normalize(eventData.title);
      const eventDate = eventData.date ? new Date(eventData.date).toISOString().slice(0, 10) : '';

      let bestMatch: any = null;
      let bestScore = 0;
      for (const eb of orgEvents) {
        const ebTitle = normalize(eb.name?.text || '');
        const ebDate = eb.start?.utc ? new Date(eb.start.utc).toISOString().slice(0, 10) : '';
        let score = 0;
        if (eventTitle && ebTitle.includes(eventTitle.slice(0, 20))) score += 3;
        if (eventTitle && eventTitle.includes(ebTitle.slice(0, 20))) score += 3;
        if (eventDate && ebDate === eventDate) score += 5;
        if (score > bestScore) { bestScore = score; bestMatch = eb; }
      }

      if (bestMatch && bestScore >= 3) {
        eventbriteId = bestMatch.id;
        // Save it so we don't have to auto-discover again
        await base44.asServiceRole.entities.Event.update(event_id, {
          eventbrite_id: eventbriteId,
          eventbrite_event_id: eventbriteId,
          eventbrite_url: bestMatch.url || null,
        });
      } else {
        return Response.json({
          error: 'Could not auto-match this event to an Eventbrite event',
          message: `Found ${orgEvents.length} org events but none matched "${eventData.title}". Set eventbrite_id manually.`,
          available_events: orgEvents.slice(0, 10).map((e: any) => ({ id: e.id, title: e.name?.text, date: e.start?.local })),
        }, { status: 400 });
      }
    }

    // ── 1. Sync event metadata from Eventbrite (venue, ticket classes, description, etc.) ──
    const eventResponse = await fetchWithRetry(
      `https://www.eventbriteapi.com/v3/events/${eventbriteId}/?expand=venue,ticket_classes,category,organizer`,
      { headers: { 'Authorization': `Bearer ${apiKey}` } }
    );

    if (eventResponse.ok) {
      const eb = await eventResponse.json();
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

      const eventUpdate: any = {};
      // Only update fields that are richer than what we have
      if (eb.name?.text) eventUpdate.title = eb.name.text;
      if (eb.description?.text) eventUpdate.description = eb.description.text;
      if (eb.start?.local) eventUpdate.date = eb.start.local;
      if (eb.end?.local) eventUpdate.end_date = eb.end.local;
      if (venue?.name) eventUpdate.venue = venue.name;
      if (fullAddress) eventUpdate.location = fullAddress;
      if (eb.logo?.url) eventUpdate.image_url = eb.logo.url;
      if (eb.url) {
        eventUpdate.eventbrite_url = eb.url;
        eventUpdate.ticket_url = eventData.ticket_url || eb.url;
      }
      if (totalCapacity > 0) eventUpdate.capacity = totalCapacity;
      if (lowestPrice > 0) eventUpdate.ticket_price = lowestPrice;
      eventUpdate.eventbrite_event_id = eventbriteId;

      if (Object.keys(eventUpdate).length > 0) {
        await base44.asServiceRole.entities.Event.update(event_id, eventUpdate);
      }
    }

    // ── 2. Paginate through ALL attendees ──
    let allAttendees: any[] = [];
    let page = 1;
    let hasMore = true;
    const maxPages = 50; // safety valve

    while (hasMore && page <= maxPages) {
      const url = `https://www.eventbriteapi.com/v3/events/${eventbriteId}/attendees/?page=${page}`;
      const response = await fetchWithRetry(url, {
        headers: { 'Authorization': `Bearer ${apiKey}` }
      });

      if (!response.ok) {
        throw new Error(`Eventbrite API error: ${response.statusText}`);
      }

      const data = await response.json();
      allAttendees = allAttendees.concat(data.attendees || []);
      hasMore = data.pagination?.has_more_items || false;
      page++;
    }

    let synced = 0;
    let created = 0;
    let updated = 0;

    for (const attendee of allAttendees) {
      try {
        const profile = attendee.profile;
        const email = profile.email;
        if (!email) continue;

        const name = `${profile.first_name || ''} ${profile.last_name || ''}`.trim();
        
        // Extract rich attendee data
        const ticketClassName = attendee.ticket_class_name || attendee.ticket_type || '';
        const orderCost = attendee.costs?.gross?.major_value || '0';
        const orderCurrency = attendee.costs?.gross?.currency || 'USD';
        const isCheckedIn = attendee.checked_in || false;
        const cancelledOrRefunded = attendee.cancelled || attendee.refunded || false;
        const orderId = attendee.order_id || '';
        const attendeeId = attendee.id || '';
        const barcode = attendee.barcodes?.[0]?.barcode || '';

        // Determine status
        let status = 'going';
        if (cancelledOrRefunded) status = 'not_going';

        // Check if RSVP already exists
        const existingRsvps = await base44.asServiceRole.entities.RSVP.filter({ 
          event_id: event_id,
          user_email: email
        });

        const rsvpData: any = {
          event_id: event_id,
          user_email: email,
          user_name: name || email,
          status,
          source: 'eventbrite',
          guest_count: 0,
          check_in_code: barcode || `EB-${attendeeId}`,
          pin: orderId ? orderId.toString().slice(-5) : Math.floor(10000 + Math.random() * 90000).toString(),
          eventbrite_attendee_id: attendeeId,
          eventbrite_check_in_source: isCheckedIn ? 'eventbrite_app' : 'app',
        };

        if (existingRsvps && existingRsvps.length > 0) {
          await base44.asServiceRole.entities.RSVP.update(existingRsvps[0].id, rsvpData);
          updated++;
        } else {
          await base44.asServiceRole.entities.RSVP.create(rsvpData);
          created++;
        }

        synced++;
      } catch (attendeeError) {
        console.error(`Error syncing Eventbrite attendee:`, attendeeError);
      }
    }

    // Update event's last sync time
    await base44.asServiceRole.entities.Event.update(event_id, {
      eventbrite_last_sync: new Date().toISOString()
    });

    // ── 3. Sync discount/promo codes ──
    let discountsSynced = 0;
    try {
      const discountRes = await fetchWithRetry(
        `https://www.eventbriteapi.com/v3/events/${eventbriteId}/discounts/`,
        { headers: { 'Authorization': `Bearer ${apiKey}` } }
      );
      if (discountRes.ok) {
        const discountData = await discountRes.json();
        const discounts = discountData.discounts || [];
        for (const d of discounts) {
          const existing = await base44.asServiceRole.entities.DiscountCode.filter({ platform_id: String(d.id), platform: 'eventbrite' });
          const codeData: any = {
            platform: 'eventbrite',
            platform_id: String(d.id),
            event_id: event_id,
            code: d.code || d.discount_code || '',
            discount_type: d.type === 'coded' && d.amount_off ? 'fixed' : 'percentage',
            discount_value: parseFloat(d.percent_off || d.amount_off || '0'),
            quantity_total: d.quantity_available || 0,
            quantity_used: d.quantity_sold || 0,
            start_date: d.start_date || null,
            end_date: d.end_date || null,
            status: (d.quantity_available && d.quantity_sold >= d.quantity_available) ? 'expired' : 'active',
          };
          if (existing.length > 0) {
            await base44.asServiceRole.entities.DiscountCode.update(existing[0].id, codeData);
          } else {
            await base44.asServiceRole.entities.DiscountCode.create(codeData);
          }
          discountsSynced++;
        }
      }
    } catch (discountErr) {
      console.error('Eventbrite discount sync (non-fatal):', discountErr);
    }

    // ── 4. Calculate revenue from attendee data ──
    let grossRevenue = 0;
    let refundsCount = 0;
    let refundsAmount = 0;
    const currency = 'USD';
    for (const att of allAttendees) {
      const cost = parseFloat(att.costs?.gross?.major_value || '0');
      if (att.cancelled || att.refunded) {
        refundsCount++;
        refundsAmount += cost;
      } else {
        grossRevenue += cost;
      }
    }
    const fees = allAttendees.reduce((s: number, a: any) => s + parseFloat(a.costs?.eventbrite_fee?.major_value || '0'), 0);
    try {
      const existingRev = await base44.asServiceRole.entities.TicketRevenue.filter({ event_id, platform: 'eventbrite' });
      const revData = {
        event_id, platform: 'eventbrite',
        gross_revenue: grossRevenue, net_revenue: grossRevenue - fees, fees,
        currency, tickets_sold: synced - refundsCount,
        refunds_count: refundsCount, refunds_amount: refundsAmount,
        last_sync: new Date().toISOString(),
      };
      if (existingRev.length > 0) {
        await base44.asServiceRole.entities.TicketRevenue.update(existingRev[0].id, revData);
      } else {
        await base44.asServiceRole.entities.TicketRevenue.create(revData);
      }
    } catch (revErr) {
      console.error('Revenue sync (non-fatal):', revErr);
    }

    return Response.json({ 
      success: true,
      synced,
      created,
      updated,
      total_attendees: allAttendees.length,
      discounts_synced: discountsSynced,
      revenue: { gross: grossRevenue, fees, refunds: refundsCount },
      message: `Synced ${synced} attendees, ${discountsSynced} discount codes from Eventbrite`
    });

  } catch (error) {
    console.error('Eventbrite sync error:', error);
    return Response.json({ 
      error: error.message,
      details: 'Check server logs for more information'
    }, { status: 500 });
  }
});