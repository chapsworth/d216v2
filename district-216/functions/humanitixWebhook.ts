import { createClientFromRequest } from './_shared/base44-compat.ts';

// Constant-time hex string comparison.
function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (req) => {
    try {
        // Create Base44 client with service role for webhook operations
        const base44 = createClientFromRequest(req);

        // Read raw body so signature verification is computed over the exact
        // bytes Humanitix signed (re-serialising via JSON.stringify is not
        // guaranteed to round-trip identically).
        const rawBody = await req.text();
        const payload = JSON.parse(rawBody);

        console.log('Humanitix webhook received:', JSON.stringify(payload, null, 2));

        // Webhook validation — secret is REQUIRED. We never accept an
        // unsigned webhook in production.
        const humanitixSignature = req.headers.get('x-humanitix-signature') || '';
        const webhookSecret = Deno.env.get('HUMANITIX_WEBHOOK_SECRET');

        if (!webhookSecret) {
            console.error('HUMANITIX_WEBHOOK_SECRET not configured — rejecting webhook');
            return Response.json({ error: 'Webhook not configured' }, { status: 500 });
        }
        if (!humanitixSignature) {
            return Response.json({ error: 'Missing signature' }, { status: 401 });
        }

        // HMAC-SHA256 signature verification (constant-time compare)
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey(
            'raw', encoder.encode(webhookSecret),
            { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
        );
        const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
        const computed = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
        if (!safeEqualHex(computed, humanitixSignature)) {
            console.error('Invalid Humanitix webhook signature');
            return Response.json({ error: 'Invalid signature' }, { status: 401 });
        }

        // Handle different Humanitix event types
        const eventType = payload.type || payload.event_type;

        if (eventType === 'ticket.purchased' || eventType === 'order.completed' || eventType === 'order.refunded') {
            // Extract order/ticket information — supports Humanitix native, Zapier nested, and Zapier flat payloads
            const order = payload.order || payload.data || payload;
            const tickets = order?.tickets || order?.line_items || [];
            const customer = order?.customer || order?.buyer || {};
            
            // Handle flat dot-notation keys from Zapier (e.g. "order.customer.email")
            const customerEmail = customer.email || order?.email || payload.email
                || payload['order.customer.email'] || payload['customer.email'];
            const customerName = customer.first_name && customer.last_name 
                ? `${customer.first_name} ${customer.last_name}`
                : customer.first_name || payload['order.customer.first_name']
                || customer.name || customerEmail;

            if (!customerEmail) {
                return Response.json({ error: 'No customer email in payload', received: Object.keys(payload) }, { status: 400 });
            }

            // Get the Humanitix event ID (nested or flat)
            const humanitixEventId = order?.event_id || order?.humanitix_event_id || order?.eventId
                || payload['order.event_id'] || payload['event_id'];

            if (!humanitixEventId) {
                console.error('No Humanitix event ID in webhook payload');
                return Response.json({ error: 'Missing event ID' }, { status: 400 });
            }

            // Find the corresponding event in our system
            const events = await base44.asServiceRole.entities.Event.filter({ 
                humanitix_id: humanitixEventId 
            });

            if (events.length === 0) {
                console.error(`No event found with humanitix_id: ${humanitixEventId}`);
                return Response.json({ 
                    error: 'Event not found',
                    message: `No event configured with Humanitix ID: ${humanitixEventId}`
                }, { status: 404 });
            }

            const event = events[0];

            // Determine RSVP status from order
            const orderStatus = order.status || order.orderStatus || '';
            const isRefund = eventType === 'order.refunded' || ['refunded', 'cancelled', 'canceled'].includes(orderStatus.toLowerCase());
            const rsvpStatus = isRefund ? 'not_going' : 'going';

            // Guest count from ticket quantity
            const ticketCount = tickets.length || (order.ticketCount || order.ticket_count || 1);
            const guestCount = Math.max(0, ticketCount - 1);

            // Generate check-in code and PIN
            const orderId = order?.id || payload['order.id'] || Date.now().toString();
            const checkInCode = `HX-${orderId}`;
            const pin = orderId.toString().slice(-5)
                || Math.floor(10000 + Math.random() * 90000).toString();

            // Check if RSVP already exists for this user and event
            const existingRsvps = await base44.asServiceRole.entities.RSVP.filter({
                event_id: event.id,
                user_email: customerEmail
            });

            const rsvpData: any = {
                event_id: event.id,
                user_email: customerEmail,
                user_name: customerName,
                status: rsvpStatus,
                guest_count: guestCount,
                check_in_code: checkInCode,
                pin: pin,
                source: 'humanitix',
            };

            if (existingRsvps.length > 0) {
                // Update existing RSVP (e.g. refund changes status)
                await base44.asServiceRole.entities.RSVP.update(existingRsvps[0].id, rsvpData);
                console.log(`Updated RSVP for ${customerEmail} at event: ${event.title} (status: ${rsvpStatus})`);
            } else {
                // Create new RSVP
                await base44.asServiceRole.entities.RSVP.create(rsvpData);
                console.log(`Created RSVP for ${customerName} (${customerEmail}) for event: ${event.title}`);
            }

            // Send confirmation email for new purchases (not refunds)
            if (!isRefund) {
                try {
                    // Check if user exists
                    let userExists = false;
                    try {
                        const users = await base44.asServiceRole.entities.User.filter({ email: customerEmail });
                        userExists = users.length > 0;
                    } catch { /* user may not exist */ }

                    await base44.asServiceRole.functions.invoke('sendEmail', {
                        type: 'rsvp_confirmation',
                        data: {
                            recipient_email: customerEmail,
                            user_name: customerName,
                            event_title: event.title,
                            event_date: new Date(event.date).toLocaleDateString('en-US', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit'
                            }),
                            event_location: event.location || event.venue || 'TBD',
                            pin: pin,
                            app_url: 'https://staff.district216.com'
                        }
                    });

                    // Send notification
                    await base44.asServiceRole.entities.Notification.create({
                        user_email: customerEmail,
                        title: "Ticket Confirmed",
                        message: `Your ticket for ${event.title} has been confirmed. Check-in PIN: ${pin}`,
                        type: "event",
                        action_url: `/events`
                    });
                } catch (emailError) {
                    console.error('Failed to send confirmation email:', emailError);
                }
            }

            // Update event sync time
            await base44.asServiceRole.entities.Event.update(event.id, {
                humanitix_last_sync: new Date().toISOString()
            });

            return Response.json({ 
                success: true,
                message: `Humanitix ${eventType} processed`,
                event: event.title,
                attendee: customerName,
                status: rsvpStatus,
            });
        } else if (eventType === 'event.updated' || eventType === 'event.created') {
            // Sync event metadata from Humanitix
            const hxEvent = payload.data || payload.event || {};
            const humanitixEventId = hxEvent.id || hxEvent.eventId;

            if (humanitixEventId) {
                const events = await base44.asServiceRole.entities.Event.filter({ humanitix_id: humanitixEventId });
                if (events.length > 0) {
                    const update: any = { humanitix_last_sync: new Date().toISOString() };
                    if (hxEvent.name) update.title = hxEvent.name;
                    if (hxEvent.description || hxEvent.summary) update.description = hxEvent.description || hxEvent.summary;
                    if (hxEvent.startDate || hxEvent.start_date) update.date = hxEvent.startDate || hxEvent.start_date;
                    if (hxEvent.endDate || hxEvent.end_date) update.end_date = hxEvent.endDate || hxEvent.end_date;
                    if (hxEvent.image || hxEvent.bannerImageUrl) update.image_url = hxEvent.image || hxEvent.bannerImageUrl;

                    const loc = hxEvent.location || hxEvent.venue || {};
                    if (loc.name) update.venue = loc.name;
                    const fullAddress = [loc.address, loc.city, loc.state, loc.postcode, loc.country].filter(Boolean).join(', ');
                    if (fullAddress) update.location = fullAddress;

                    await base44.asServiceRole.entities.Event.update(events[0].id, update);
                }
            }

            return Response.json({ success: true, message: 'Event metadata synced' });
        }

        // Unknown event type
        console.log(`Unhandled Humanitix event type: ${eventType}`);
        return Response.json({ 
            success: true,
            message: 'Event type not processed'
        });

    } catch (error) {
        console.error('Humanitix webhook error:', error);
        return Response.json({ 
            error: error.message,
            stack: error.stack
        }, { status: 500 });
    }
});