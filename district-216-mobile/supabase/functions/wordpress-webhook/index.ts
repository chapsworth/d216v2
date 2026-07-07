// supabase/functions/wordpress-webhook/index.ts
// Webhook for WordPress user create/update/delete events
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GUEST_ALLOWANCE: Record<string, number> = {
  business: 12,
  marquee: 8,
  tdh: 6,
  online: 0,
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Validate webhook secret
    const webhookSecret = Deno.env.get('WORDPRESS_WEBHOOK_SECRET');
    if (webhookSecret) {
      const providedSecret = req.headers.get('x-webhook-secret') || req.headers.get('x-wp-webhook-secret');
      if (providedSecret !== webhookSecret) {
        return new Response(JSON.stringify({ error: 'Invalid webhook secret' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const payload = await req.json();
    const action = payload.action || payload.hook || 'update';
    const userData = payload.user || payload.data || payload;

    const email = (userData.email || userData.user_email || '').toLowerCase();
    if (!email) {
      return new Response(JSON.stringify({ received: true, skipped: 'no email' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'delete' || action === 'user.deleted') {
      // Soft handling — don't actually delete, just log
      return new Response(
        JSON.stringify({ received: true, action: 'delete_skipped', email }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const fullName =
      userData.display_name ||
      `${userData.first_name || ''} ${userData.last_name || ''}`.trim() ||
      email;

    // Extract membership tier from meta
    const meta = userData.meta_data || userData.metadata || {};
    const tier =
      (Array.isArray(meta) ? meta.find((m: any) => m.key === 'membership_tier')?.value : meta.membership_tier) ||
      'online';

    const bio = Array.isArray(meta) ? meta.find((m: any) => m.key === 'bio')?.value || '' : meta.bio || '';
    const interests = Array.isArray(meta)
      ? (meta.find((m: any) => m.key === 'interests')?.value || '').split(',').map((s: string) => s.trim()).filter(Boolean)
      : [];

    const { data: existing } = await supabase
      .from('members')
      .select('id, guests_remaining')
      .eq('user_email', email)
      .maybeSingle();

    if (existing) {
      await supabase.from('members').update({
        full_name: fullName,
        name: fullName,
        membership_tier: tier,
        wordpress_id: String(userData.id || ''),
        bio,
        interests: interests.length > 0 ? interests : undefined,
      }).eq('id', existing.id);
    } else {
      const guestAllowance = GUEST_ALLOWANCE[tier] || 0;
      await supabase.from('members').insert({
        user_email: email,
        created_by: email,
        full_name: fullName,
        name: fullName,
        membership_tier: tier,
        wordpress_id: String(userData.id || ''),
        bio,
        interests,
        guests_remaining: guestAllowance,
        annual_guest_allowance: guestAllowance,
        joined_date: userData.registered_date || new Date().toISOString(),
      });

      // Send welcome notification
      await supabase.from('notifications').insert({
        user_email: email,
        title: 'Welcome to District 216!',
        message: `Your ${tier} membership has been activated.`,
        type: 'membership',
      });
    }

    return new Response(
      JSON.stringify({ success: true, action, email }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
