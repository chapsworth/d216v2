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

        if (!isSystemCall) {
            const user = await base44.auth.me();
            if (!user || user.role !== 'admin') {
                return Response.json({ error: 'Unauthorized' }, { status: 401 });
            }
        }

        // Get request data
        const { event_id } = await req.json();

        if (!event_id) {
            return Response.json({ error: 'event_id is required' }, { status: 400 });
        }

        // Get the event
        const event = await base44.asServiceRole.entities.Event.filter({ id: event_id });
        if (event.length === 0) {
            return Response.json({ error: 'Event not found' }, { status: 404 });
        }

        const eventData = event[0];
        let humanitixId = eventData.humanitix_id || eventData.humanitix_event_id;

        const humanitixApiKey = Deno.env.get('HUMANITIX_API_KEY');
        if (!humanitixApiKey) {
            return Response.json({ 
                error: 'Humanitix API key not configured',
                message: 'Please set HUMANITIX_API_KEY in environment variables'
            }, { status: 500 });
        }

        const headers = {
            'Authorization': `Bearer ${humanitixApiKey}`,
            'Content-Type': 'application/json'
        };

        // ── Auto-discover: if no humanitix_id, search the org's events by title/date ──
        if (!humanitixId) {
            const discoverRes = await fetchWithRetry('https://api.humanitix.com/v1/events', { headers });
            if (!discoverRes.ok) {
                return Response.json({
                    error: 'No Humanitix ID on event and could not fetch Humanitix events list',
                    message: 'Set humanitix_id on the event manually',
                }, { status: 400 });
            }
            const discoverData = await discoverRes.json();
            const hxEvents = discoverData.data || discoverData.events || discoverData || [];

            const normalize = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const eventTitle = normalize(eventData.title);
            const eventDate = eventData.date ? new Date(eventData.date).toISOString().slice(0, 10) : '';

            let bestMatch: any = null;
            let bestScore = 0;
            for (const hx of (Array.isArray(hxEvents) ? hxEvents : [])) {
                const hxTitle = normalize(hx.name || hx.title || '');
                const hxDate = (hx.startDate || hx.start_date) ? new Date(hx.startDate || hx.start_date).toISOString().slice(0, 10) : '';
                let score = 0;
                if (eventTitle && hxTitle.includes(eventTitle.slice(0, 20))) score += 3;
                if (eventTitle && eventTitle.includes(hxTitle.slice(0, 20))) score += 3;
                if (eventDate && hxDate === eventDate) score += 5;
                if (score > bestScore) { bestScore = score; bestMatch = hx; }
            }

            if (bestMatch && bestScore >= 3) {
                humanitixId = bestMatch.id || bestMatch._id;
                await base44.asServiceRole.entities.Event.update(event_id, {
                    humanitix_id: humanitixId,
                    humanitix_event_id: humanitixId,
                    humanitix_url: bestMatch.url || bestMatch.eventUrl || null,
                });
            } else {
                return Response.json({
                    error: 'Could not auto-match this event to a Humanitix event',
                    message: `Found ${Array.isArray(hxEvents) ? hxEvents.length : 0} events but none matched "${eventData.title}". Set humanitix_id manually.`,
                    available_events: (Array.isArray(hxEvents) ? hxEvents : []).slice(0, 10).map((e: any) => ({ id: e.id || e._id, title: e.name || e.title, date: e.startDate || e.start_date })),
                }, { status: 400 });
            }
        }

        // ── 1. Sync event metadata from Humanitix ──
        try {
            const eventMetaUrl = `https://api.humanitix.com/v1/events/${humanitixId}`;
            const eventMetaResp = await fetchWithRetry(eventMetaUrl, { headers });

            if (eventMetaResp.ok) {
                const hxEvent = await eventMetaResp.json();
                const hx = hxEvent.data || hxEvent;

                const eventUpdate: any = {};

                if (hx.name) eventUpdate.title = hx.name;
                if (hx.description || hx.summary) eventUpdate.description = hx.description || hx.summary;
                if (hx.startDate || hx.start_date) eventUpdate.date = hx.startDate || hx.start_date;
                if (hx.endDate || hx.end_date) eventUpdate.end_date = hx.endDate || hx.end_date;
                if (hx.location?.name || hx.venue?.name) eventUpdate.venue = hx.location?.name || hx.venue?.name;

                // Build full address
                const loc = hx.location || hx.venue || {};
                const fullAddress = [loc.address, loc.street, loc.city, loc.state, loc.postcode, loc.country]
                    .filter(Boolean).join(', ');
                if (fullAddress) eventUpdate.location = fullAddress;

                if (hx.image || hx.bannerImageUrl || hx.banner_image_url) {
                    eventUpdate.image_url = hx.image || hx.bannerImageUrl || hx.banner_image_url;
                }
                if (hx.url || hx.eventUrl || hx.event_url) {
                    const hxUrl = hx.url || hx.eventUrl || hx.event_url;
                    eventUpdate.humanitix_url = hxUrl;
                    eventUpdate.ticket_url = eventData.ticket_url || hxUrl;
                }

                // Capacity from ticket types
                const ticketTypes = hx.ticketTypes || hx.ticket_types || [];
                const totalCapacity = ticketTypes.reduce((sum: number, t: any) => sum + (t.quantity || t.totalQuantity || 0), 0);
                if (totalCapacity > 0) eventUpdate.capacity = totalCapacity;

                // Cheapest non-free ticket price
                const paidTickets = ticketTypes.filter((t: any) => (t.price || 0) > 0);
                if (paidTickets.length > 0) {
                    eventUpdate.ticket_price = Math.min(...paidTickets.map((t: any) => t.price || 0));
                }

                eventUpdate.humanitix_event_id = humanitixId;

                if (Object.keys(eventUpdate).length > 0) {
                    await base44.asServiceRole.entities.Event.update(event_id, eventUpdate);
                }
            }
        } catch (metaError) {
            console.error('Humanitix event metadata sync error (non-fatal):', metaError);
        }

        // ── 2. Paginate through ALL orders ──
        let allOrders: any[] = [];
        let page = 1;
        let hasMore = true;

        while (hasMore) {
            const ordersUrl = `https://api.humanitix.com/v1/events/${humanitixId}/orders?page=${page}&limit=100`;
            const response = await fetchWithRetry(ordersUrl, { headers });

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Humanitix API error:', errorText);
                return Response.json({ 
                    error: 'Failed to fetch from Humanitix',
                    details: errorText
                }, { status: response.status });
            }

            const humanitixData = await response.json();
            const orders = humanitixData.data || humanitixData.orders || [];
            allOrders = allOrders.concat(orders);

            // Check pagination
            const pagination = humanitixData.pagination || humanitixData.meta || {};
            hasMore = orders.length > 0 && (pagination.hasNextPage || pagination.has_next_page || false);
            page++;

            // Safety valve — stop at 50 pages
            if (page > 50) break;
        }

        console.log(`Fetched ${allOrders.length} orders from Humanitix for event: ${eventData.title}`);

        let newRsvps = 0;
        let updatedRsvps = 0;
        let skipped = 0;

        // Process each order
        for (const order of allOrders) {
            const customer = order.customer || order.buyer || {};
            const customerEmail = customer.email;
            const customerName = customer.first_name && customer.last_name 
                ? `${customer.first_name} ${customer.last_name}`
                : customer.name || customerEmail;

            if (!customerEmail) {
                console.log('Skipping order without customer email');
                skipped++;
                continue;
            }

            const tickets = order.tickets || order.line_items || [];
            const ticketCount = tickets.length || 1;
            const guestCount = Math.max(0, ticketCount - 1);

            // Order status
            const orderStatus = order.status || order.orderStatus || '';
            const isCancelled = ['cancelled', 'canceled', 'refunded'].includes(orderStatus.toLowerCase());
            const rsvpStatus = isCancelled ? 'not_going' : 'going';

            // Check if RSVP already exists
            const existingRsvps = await base44.asServiceRole.entities.RSVP.filter({
                event_id: event_id,
                user_email: customerEmail
            });

            // Generate check-in code and PIN
            const checkInCode = `HX-${order.id || order.orderNumber || Date.now()}`;
            const pin = (order.orderNumber || order.id || '').toString().slice(-5) 
                || Math.floor(10000 + Math.random() * 90000).toString();

            const rsvpData: any = {
                event_id: event_id,
                user_email: customerEmail,
                user_name: customerName,
                status: rsvpStatus,
                source: 'humanitix',
                guest_count: guestCount,
                check_in_code: checkInCode,
                pin: pin,
            };

            if (existingRsvps.length > 0) {
                await base44.asServiceRole.entities.RSVP.update(existingRsvps[0].id, rsvpData);
                updatedRsvps++;
            } else {
                await base44.asServiceRole.entities.RSVP.create(rsvpData);
                newRsvps++;
                console.log(`Created RSVP for ${customerName} (${customerEmail})`);
            }
        }

        // Update last sync time
        await base44.asServiceRole.entities.Event.update(event_id, {
            humanitix_last_sync: new Date().toISOString()
        });

        // ── 3. Calculate revenue from order data ──
        let grossRevenue = 0;
        let refundsCount = 0;
        let refundsAmount = 0;
        for (const order of allOrders) {
            const total = parseFloat(order.total || order.amount || order.orderTotal || '0');
            const orderStatus = (order.status || '').toLowerCase();
            if (['cancelled', 'canceled', 'refunded'].includes(orderStatus)) {
                refundsCount++;
                refundsAmount += total;
            } else {
                grossRevenue += total;
            }
        }
        try {
            const existingRev = await base44.asServiceRole.entities.TicketRevenue.filter({ event_id, platform: 'humanitix' });
            const revData = {
                event_id, platform: 'humanitix',
                gross_revenue: grossRevenue, net_revenue: grossRevenue, fees: 0,
                currency: 'USD', tickets_sold: newRsvps + updatedRsvps - refundsCount,
                refunds_count: refundsCount, refunds_amount: refundsAmount,
                last_sync: new Date().toISOString(),
            };
            if (existingRev.length > 0) {
                await base44.asServiceRole.entities.TicketRevenue.update(existingRev[0].id, revData);
            } else {
                await base44.asServiceRole.entities.TicketRevenue.create(revData);
            }
        } catch (revErr) {
            console.error('Humanitix revenue sync (non-fatal):', revErr);
        }

        return Response.json({
            success: true,
            message: `Synced ${allOrders.length} orders from Humanitix`,
            total_orders: allOrders.length,
            new_rsvps: newRsvps,
            updated_rsvps: updatedRsvps,
            skipped,
            revenue: { gross: grossRevenue, refunds: refundsCount },
            event_title: eventData.title
        });

    } catch (error) {
        console.error('Humanitix sync error:', error);
        return Response.json({ 
            error: error.message,
            stack: error.stack
        }, { status: 500 });
    }
});