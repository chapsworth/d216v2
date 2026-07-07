import { createClientFromRequest } from '../_shared/base44-compat.ts';

// Scheduled function: sends event reminder emails 24h before events
// Set up as a daily cron job (e.g., every day at 9am)
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const base44 = createClientFromRequest(req);

    // Optional cron secret validation
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (cronSecret) {
      const authHeader = req.headers.get('Authorization');
      if (authHeader !== `Bearer ${cronSecret}`) {
        const body = await req.clone().json().catch(() => ({}));
        if (body.cron_secret !== cronSecret) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }
      }
    }

    // Find events happening in the next 24-26 hours (window to avoid duplicates)
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const windowEnd = new Date(now.getTime() + 26 * 60 * 60 * 1000);

    // Get all upcoming events
    const events = await base44.asServiceRole.entities.Event.list('date');
    
    // Filter events happening in the reminder window
    const upcomingEvents = events.filter((event: any) => {
      const eventDate = new Date(event.date);
      return eventDate >= tomorrow && eventDate <= windowEnd;
    });

    console.log(`Found ${upcomingEvents.length} events in reminder window`);

    let emailsSent = 0;
    let errors = 0;

    for (const event of upcomingEvents) {
      try {
        // Get RSVPs for this event
        const rsvps = await base44.asServiceRole.entities.RSVP.filter({
          event_id: String(event.id),
          status: 'going',
        });

        console.log(`Event "${event.title}": ${rsvps.length} RSVPs`);

        for (const rsvp of rsvps) {
          try {
            const eventDate = new Date(event.date);
            const timeUntil = 'tomorrow';

            await base44.functions.invoke('sendEmail', {
              type: 'event_reminder',
              data: {
                recipient_email: rsvp.user_email,
                user_name: rsvp.user_name || rsvp.user_email.split('@')[0],
                event_title: event.title,
                event_date: eventDate.toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                }),
                event_location: event.location || event.venue || '',
                time_until: timeUntil,
                pin: rsvp.pin || '',
                app_url: Deno.env.get('APP_URL') || 'https://app.district216.com',
              },
            });

            emailsSent++;
          } catch (emailErr) {
            console.error(`Failed to send reminder to ${rsvp.user_email}:`, emailErr);
            errors++;
          }
        }
      } catch (eventErr) {
        console.error(`Failed to process event ${event.id}:`, eventErr);
        errors++;
      }
    }

    return Response.json({
      success: true,
      events_checked: upcomingEvents.length,
      emails_sent: emailsSent,
      errors,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('Event reminder error:', err);
    return Response.json({ error: err.message }, { status: 500 });
  }
});
