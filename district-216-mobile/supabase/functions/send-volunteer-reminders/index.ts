// supabase/functions/send-volunteer-reminders/index.ts
// Sends 24-hour reminders to confirmed volunteers with upcoming shifts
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

    const RESEND_KEY = Deno.env.get('RESEND_API_KEY') || '';
    const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'team@district216.com';

    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Find assignments with shifts in next 24 hours that haven't been reminded
    const { data: assignments } = await supabase
      .from('volunteer_assignments')
      .select('*, shift:volunteer_shifts(*)')
      .eq('reminder_sent', false)
      .in('status', ['assigned', 'confirmed']);

    const upcoming = (assignments || []).filter((a: any) => {
      if (!a.shift?.start_time) return false;
      const shiftTime = new Date(a.shift.start_time);
      return shiftTime >= now && shiftTime <= in24h;
    });

    let sent = 0;

    for (const assignment of upcoming) {
      const email = assignment.volunteer_email;
      if (!email) continue;

      const shiftStart = new Date(assignment.shift.start_time);
      const shiftEnd = assignment.shift.end_time ? new Date(assignment.shift.end_time) : null;

      const html = `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#20124D;padding:32px;border-radius:12px;color:#fff;">
          <h2 style="color:#727CFF;">Volunteer Reminder ⏰</h2>
          <p style="color:#e0e0e0;">Hey ${assignment.volunteer_name || 'there'},</p>
          <p style="color:#e0e0e0;">This is a reminder that your volunteer shift is coming up!</p>
          <div style="background:rgba(50,16,252,0.2);padding:16px;border-radius:8px;margin:16px 0;">
            <p style="color:#fff;margin:4px 0;">⏰ <strong>${shiftStart.toLocaleString()}</strong>${shiftEnd ? ` - ${shiftEnd.toLocaleTimeString()}` : ''}</p>
            ${assignment.shift.location ? `<p style="color:#fff;margin:4px 0;">📍 ${assignment.shift.location}</p>` : ''}
            ${assignment.shift.special_instructions ? `<p style="color:#fff;margin:4px 0;">📝 ${assignment.shift.special_instructions}</p>` : ''}
          </div>
          <p style="color:#e0e0e0;">Thank you for volunteering with District 216!</p>
          <hr style="border-color:#3210FC;margin:24px 0;" />
          <p style="color:#727CFF;font-size:12px;">District 216 • Volunteer Team</p>
        </div>`;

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
            subject: 'Volunteer Shift Reminder — District 216',
            html,
          }),
        });

        if (resp.ok) {
          await supabase
            .from('volunteer_assignments')
            .update({ reminder_sent: true })
            .eq('id', assignment.id);
          sent++;
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, reminders_sent: sent, total_upcoming: upcoming.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
