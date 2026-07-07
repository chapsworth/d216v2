import { createClientFromRequest } from '../_shared/base44-compat.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = Deno.env.get('EVENTBRITE_API_KEY');
    const orgId = Deno.env.get('EVENTBRITE_ORGANIZATION_ID');

    if (!apiKey || !orgId) {
      return Response.json({ 
        error: 'Eventbrite credentials not configured',
        message: 'Please set EVENTBRITE_API_KEY and EVENTBRITE_ORGANIZATION_ID in settings'
      }, { status: 400 });
    }

    // Fetch events with full venue + ticket_classes expansion
    const eventsUrl = `https://www.eventbriteapi.com/v3/organizations/${orgId}/events/?status=live,started,ended&order_by=start_desc&expand=venue,ticket_classes,category,organizer`;
    const response = await fetch(eventsUrl, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Eventbrite API error: ${errorData.error_description || response.statusText}`);
    }

    const data = await response.json();
    const events = data.events || [];

    // Transform with ALL available data
    const transformedEvents = events.map((event: any) => {
      // Build full address from venue components
      const venue = event.venue;
      const addr = venue?.address || {};
      const fullAddress = [addr.address_1, addr.address_2, addr.city, addr.region, addr.postal_code, addr.country]
        .filter(Boolean).join(', ');

      // Get ticket pricing (lowest non-free price, or 0)
      const ticketClasses = event.ticket_classes || [];
      const paidTickets = ticketClasses.filter((t: any) => !t.free && t.cost);
      const lowestPrice = paidTickets.length > 0
        ? Math.min(...paidTickets.map((t: any) => parseFloat(t.cost?.major_value || '0')))
        : 0;
      const currency = paidTickets[0]?.cost?.currency || 'USD';

      // Total capacity across all ticket classes
      const totalCapacity = ticketClasses.reduce((sum: number, t: any) => sum + (t.quantity_total || 0), 0);
      const totalSold = ticketClasses.reduce((sum: number, t: any) => sum + (t.quantity_sold || 0), 0);

      return {
        eventbrite_id: event.id,
        title: event.name?.text || event.name?.html || 'Untitled',
        description: event.description?.text || event.summary || '',
        url: event.url,
        eventbrite_url: event.url,
        status: event.status,
        date: event.start?.local || event.start?.utc,
        end_date: event.end?.local || event.end?.utc,
        start_utc: event.start?.utc,
        end_utc: event.end?.utc,
        timezone: event.start?.timezone,
        capacity: totalCapacity || event.capacity || 0,
        tickets_sold: totalSold,
        ticket_price: lowestPrice,
        currency,
        is_free: event.is_free,
        is_online: event.online_event || false,
        venue_name: venue?.name || (event.online_event ? 'Online' : ''),
        venue_address: fullAddress || addr.localized_address_display || '',
        venue_city: addr.city || '',
        venue_state: addr.region || '',
        venue_country: addr.country || '',
        venue_latitude: addr.latitude || null,
        venue_longitude: addr.longitude || null,
        image_url: event.logo?.url || event.logo?.original?.url || null,
        category: event.category?.name || event.subcategory?.name || '',
        organizer_name: event.organizer?.name || '',
        series_id: event.series_id || null,
        is_series: !!event.series_id,
        listing_privacy: event.listed ? 'public' : 'private',
        ticket_classes: ticketClasses.map((t: any) => ({
          id: t.id,
          name: t.name,
          description: t.description || '',
          free: t.free || false,
          price: t.cost?.major_value || '0',
          currency: t.cost?.currency || currency,
          quantity_total: t.quantity_total || 0,
          quantity_sold: t.quantity_sold || 0,
          sales_start: t.sales_start,
          sales_end: t.sales_end,
          hidden: t.hidden || false,
        })),
      };
    });

    // Parse body to check if auto-import was requested
    let autoImport = false;
    try {
      const body = await req.clone().json();
      autoImport = body?.auto_import === true;
    } catch { /* GET requests won't have JSON body */ }

    let imported = 0;
    let updated = 0;

    if (autoImport) {
      for (const eb of transformedEvents) {
        // Check if event already exists by eventbrite_id
        const existing = await base44.asServiceRole.entities.Event.filter({ eventbrite_id: eb.eventbrite_id });

        const eventData: any = {
          title: eb.title,
          description: eb.description,
          date: eb.date,
          end_date: eb.end_date,
          location: eb.venue_address || eb.venue_name,
          venue: eb.venue_name,
          image_url: eb.image_url,
          capacity: eb.capacity,
          ticket_price: eb.ticket_price,
          ticket_url: eb.url,
          eventbrite_id: eb.eventbrite_id,
          eventbrite_event_id: eb.eventbrite_id,
          eventbrite_url: eb.url,
          eventbrite_last_sync: new Date().toISOString(),
        };

        // Determine event_type from online/venue
        if (eb.is_online) {
          eventData.event_type = 'online';
        }

        if (existing.length > 0) {
          await base44.asServiceRole.entities.Event.update(existing[0].id, eventData);
          updated++;
        } else {
          eventData.event_type = eventData.event_type || 'district_house';
          await base44.asServiceRole.entities.Event.create(eventData);
          imported++;
        }
      }
    }

    return Response.json({ 
      success: true,
      count: transformedEvents.length,
      events: transformedEvents,
      ...(autoImport ? { imported, updated, message: `Imported ${imported} new, updated ${updated} existing events` } : {}),
    });

  } catch (error) {
    console.error('Eventbrite fetch error:', error);
    return Response.json({ 
      error: error.message,
      details: 'Check server logs for more information'
    }, { status: 500 });
  }
});