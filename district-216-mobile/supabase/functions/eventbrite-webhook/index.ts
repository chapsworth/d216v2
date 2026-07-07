// supabase/functions/eventbrite-webhook/index.ts
// Webhook handler for Eventbrite order.placed / attendee.updated
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function generatePin(): string {
  return String(Math.floor(10000 + Math.random() * 90000));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const EB_TOKEN = Deno.env.get('EVENTBRITE_API_KEY') || '';
    const payload = await req.json();
    const action = payload.config?.action || payload.action || '';
    const apiUrl = payload.api_url || '';

    if (!apiUrl) {
      return new Response(JSON.stringify({ received: true, skipped: 'no api_url' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch attendee/order data from Eventbrite
    const resp = await fetch(`${apiUrl}?token=${EB_TOKEN}&expand=event`);
    if (!resp.ok) {
      return new Response(JSON.stringify({ error: 'Failed to fetch from Eventbrite' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const data = await resp.json();

    // Determine attendees
    let attendees: any[] = [];
    if (data.attendees) {
      attendees = data.attendees;
    } else if (data.profile) {
      attendees = [data];
    }

    const eventbriteEventId = data.event_id || data.event?.id;
    if (!eventbriteEventId) {
      return new Response(JSON.stringify({ received: true, skipped: 'no event_id' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Find matching event in our DB
    const { data: event } = await supabase
      .from('events')
      .select('id')
      .eq('eventbrite_id', String(eventbriteEventId))
      .maybeSingle();

    if (!event) {
      return new Response(JSON.stringify({ received: true, skipped: 'event not found in DB' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let created = 0;
    for (const att of attendees) {
      const email = att.profile?.email?.toLowerCase();
      if (!email) continue;
      const name = `${att.profile?.first_name || ''} ${att.profile?.last_name || ''}`.trim();

      const { data: existing } = await supabase
        .from('rsvps')
        .select('id')
        .eq('event_id', event.id)
        .eq('user_email', email)
        .maybeSingle();

      if (!existing) {
        const pin = generatePin();
        await supabase.from('rsvps').insert({
          event_id: event.id,
          user_email: email,
          user_name: name,
          status: 'going',
          source: 'eventbrite',
          check_in_code: 'EB-' + Math.random().toString(36).substring(2, 10).toUpperCase(),
          pin,
          rsvp_date: new Date().toISOString(),
        });
        created++;

        // Send confirmation notification
        await supabase.from('notifications').insert({
          user_email: email,
          title: 'RSVP Confirmed',
          message: `Your ticket for the event has been confirmed. PIN: ${pin}`,
          type: 'rsvp',
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, action, created }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
