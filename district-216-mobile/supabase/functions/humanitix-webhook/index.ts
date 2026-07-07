// supabase/functions/humanitix-webhook/index.ts
// Webhook handler for Humanitix ticket.purchased / order.completed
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

    const payload = await req.json();
    const eventType = payload.type || payload.event || '';
    const orderData = payload.data || payload.order || payload;

    const humanitixEventId = orderData.event_id || orderData.eventId;
    if (!humanitixEventId) {
      return new Response(JSON.stringify({ received: true, skipped: 'no event_id' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: event } = await supabase
      .from('events')
      .select('id')
      .eq('humanitix_id', String(humanitixEventId))
      .maybeSingle();

    if (!event) {
      return new Response(JSON.stringify({ received: true, skipped: 'event not found in DB' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const tickets = orderData.tickets || orderData.items || [];
    const buyerEmail = (orderData.email || orderData.buyer?.email || '').toLowerCase();
    const buyerName = orderData.buyer?.name ||
      `${orderData.buyer?.first_name || ''} ${orderData.buyer?.last_name || ''}`.trim();

    let created = 0;

    // Process each ticket holder
    const ticketHolders = tickets.length > 0
      ? tickets.map((t: any) => ({
          email: (t.email || t.attendee_email || buyerEmail).toLowerCase(),
          name: t.name || t.attendee_name || buyerName || buyerEmail,
        }))
      : [{ email: buyerEmail, name: buyerName || buyerEmail }];

    for (const holder of ticketHolders) {
      if (!holder.email) continue;

      const { data: existing } = await supabase
        .from('rsvps')
        .select('id')
        .eq('event_id', event.id)
        .eq('user_email', holder.email)
        .maybeSingle();

      if (!existing) {
        const pin = generatePin();
        await supabase.from('rsvps').insert({
          event_id: event.id,
          user_email: holder.email,
          user_name: holder.name,
          status: 'going',
          source: 'humanitix',
          check_in_code: 'HX-' + Math.random().toString(36).substring(2, 10).toUpperCase(),
          pin,
          rsvp_date: new Date().toISOString(),
        });
        created++;

        await supabase.from('notifications').insert({
          user_email: holder.email,
          title: 'Ticket Confirmed',
          message: `Your ticket has been confirmed. PIN: ${pin}`,
          type: 'rsvp',
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, eventType, created }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
