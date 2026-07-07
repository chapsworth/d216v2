// supabase/functions/send-bulk-volunteer-message/index.ts
// Send bulk email to selected volunteers
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { emails, subject, body, event_id, role_name, status } = await req.json();
    const RESEND_KEY = Deno.env.get('RESEND_API_KEY') || '';
    const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'team@district216.com';

    let recipientEmails: string[] = emails || [];

    // If no explicit emails, fetch from volunteer_assignments + shifts
    if (!recipientEmails.length) {
      let query = supabase
        .from('volunteer_assignments')
        .select('volunteer_email, volunteer_name, shift:volunteer_shifts(event_id, role_id)');
      if (status) query = query.eq('status', status);
      const { data: vols } = await query;
      // Filter by event_id or role_name if provided (via the joined shift)
      let filtered = vols || [];
      if (event_id) filtered = filtered.filter((v: any) => v.shift?.event_id === event_id);
      if (role_name) filtered = filtered.filter((v: any) => v.shift?.role_id === role_name);
      recipientEmails = [...new Set(filtered.map((v: any) => v.volunteer_email).filter(Boolean))];
    }

    // Deduplicate
    recipientEmails = [...new Set(recipientEmails.map((e: string) => e.toLowerCase()))];

    const results: any[] = [];

    for (const email of recipientEmails) {
      // Personalize message
      const personalBody = (body || '')
        .replace(/\{email\}/g, email)
        .replace(/\{name\}/g, email.split('@')[0]);

      try {
        if (RESEND_KEY) {
          const resp = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${RESEND_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: FROM_EMAIL,
              to: email,
              subject: subject || 'Message from District 216',
              html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#20124D;padding:32px;border-radius:12px;color:#fff;">
                <h2 style="color:#727CFF;">${subject || 'District 216'}</h2>
                <div style="color:#e0e0e0;line-height:1.6;">${personalBody}</div>
                <hr style="border-color:#3210FC;margin:24px 0;" />
                <p style="color:#727CFF;font-size:12px;">District 216 • Volunteer Team</p>
              </div>`,
            }),
          });
          results.push({ email, success: resp.ok });
        } else {
          // No email service configured — log only
          results.push({ email, success: false, reason: 'No email service configured' });
        }
      } catch (sendErr: any) {
        results.push({ email, success: false, reason: sendErr.message });
      }
    }

    // Create notification records
    for (const email of recipientEmails) {
      await supabase.from('notifications').insert({
        user_email: email,
        title: subject || 'Volunteer Message',
        message: body || '',
        type: 'volunteer',
      });
    }

    const sent = results.filter((r) => r.success).length;
    return new Response(
      JSON.stringify({ success: true, sent, failed: results.length - sent, total: results.length, results }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
