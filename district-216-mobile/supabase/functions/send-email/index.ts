// supabase/functions/send-email/index.ts
// Branded transactional email sender for District 216.
// Default FROM: District 216 <hello@district216.com> (override via FROM_EMAIL secret).
// Requires RESEND_API_KEY.
//
// Accepts EITHER:
//   { to, type: '<template_key>', ...templateData }
//   { to, subject, html }                          // raw passthrough
//
// Template keys: rsvp_confirmation, welcome_member, event_reminder,
// check_in_confirmation, task_assigned, task_completed, role_changed,
// tier_changed, member_checked_in, guest_added, comp_added, admin_alert,
// default.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const BRAND = {
  primary: '#3210FC',
  primaryLight: '#727CFF',
  bg: '#0f0a2e',
  card: '#1a1145',
  border: 'rgba(114,124,255,0.2)',
  text: '#f5f5ff',
  textDim: '#b8bcd6',
  textMuted: '#7a7e9a',
  success: '#22c55e',
  warning: '#f59e0b',
  danger: '#ef4444',
};

const APP_URL = 'https://staff.district216.com';

function esc(s: any) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function shell({ preheader = '', accent = BRAND.primary, title, intro, bodyHtml, cta, footerNote }: any) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><meta name="color-scheme" content="dark"/><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${BRAND.bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${BRAND.text};">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${esc(preheader || title)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.bg};padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;">
<tr><td style="padding:0 8px 16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="font-weight:800;font-size:18px;letter-spacing:0.18em;color:${BRAND.primaryLight};">DISTRICT&nbsp;216</td>
<td align="right" style="font-size:11px;color:${BRAND.textMuted};letter-spacing:0.12em;">STAFF&nbsp;NOTIFICATION</td>
</tr></table></td></tr>
<tr><td style="background:${BRAND.card};border:1px solid ${BRAND.border};border-radius:18px;overflow:hidden;">
<div style="height:4px;background:linear-gradient(90deg,${accent},${BRAND.primaryLight});"></div>
<div style="padding:28px 28px 8px;">
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:${BRAND.text};letter-spacing:-0.01em;">${esc(title)}</h1>
${intro ? `<p style="margin:0 0 18px;color:${BRAND.textDim};font-size:15px;line-height:1.55;">${intro}</p>` : ''}
</div>
<div style="padding:0 28px 24px;">${bodyHtml || ''}</div>
${cta ? `<div style="padding:0 28px 28px;"><a href="${esc(cta.url)}" style="display:inline-block;background:${BRAND.primary};color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px;">${esc(cta.label)} &rarr;</a></div>` : ''}
</td></tr>
<tr><td style="padding:18px 12px 8px;text-align:center;color:${BRAND.textMuted};font-size:12px;line-height:1.6;">
${footerNote ? `<div style="margin-bottom:8px;color:${BRAND.textDim};">${footerNote}</div>` : ''}
<div>District 216 &middot; <a href="${APP_URL}" style="color:${BRAND.primaryLight};text-decoration:none;">staff.district216.com</a></div>
<div style="margin-top:4px;">You received this because you are part of the District 216 staff team.</div>
</td></tr></table></td></tr></table></body></html>`;
}

function infoTable(rows: Array<[string, any]>) {
  const f = rows.filter(([, v]) => v != null && String(v).length > 0);
  if (!f.length) return '';
  const body = f.map(([k, v]) => `<tr>
    <td style="padding:8px 0;color:${BRAND.textMuted};font-size:12px;letter-spacing:0.08em;text-transform:uppercase;width:130px;">${esc(k)}</td>
    <td style="padding:8px 0;color:${BRAND.text};font-size:15px;">${esc(v)}</td></tr>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:rgba(50,16,252,0.08);border:1px solid ${BRAND.border};border-radius:12px;padding:6px 16px;">${body}</table>`;
}

function pinBlock(pin: string) {
  return `<div style="margin:18px 0;background:${BRAND.primary};border-radius:14px;padding:18px;text-align:center;">
    <div style="color:#dcdfff;font-size:11px;letter-spacing:0.18em;margin-bottom:6px;">CHECK-IN PIN</div>
    <div style="color:#fff;font-size:36px;font-weight:800;letter-spacing:14px;">${esc(pin)}</div></div>`;
}

function buildTemplate(type: string, data: any): { subject: string; html: string } {
  const userName = data.user_name || data.name || 'there';
  const eventName = data.event_name || data.event || 'the event';
  const eventDate = data.event_date || '';
  const eventLocation = data.event_location || data.event_loc || '';
  const actorName = data.actor_name || data.changed_by || 'A staff member';
  const taskName = data.task_name || 'a task';

  switch (type) {
    case 'rsvp_confirmation':
      return {
        subject: `RSVP confirmed: ${eventName}`,
        html: shell({
          title: `You're on the list, ${userName}.`,
          preheader: `Your RSVP for ${eventName} is confirmed.`,
          intro: `Your RSVP for <strong>${esc(eventName)}</strong> has been recorded. Save the PIN below \u2014 door staff can use it to check you in faster.`,
          bodyHtml: (data.pin ? pinBlock(data.pin) : '') + infoTable([['When', eventDate], ['Where', eventLocation]]),
          cta: { label: 'View event details', url: `${APP_URL}/EventDetail?id=${encodeURIComponent(data.event_id || '')}` },
        }),
      };
    case 'welcome_member':
      return {
        subject: 'Welcome to District 216',
        html: shell({
          title: `Welcome, ${userName}.`,
          preheader: 'Your District 216 membership is live.',
          intro: `You're now a <strong>${esc(data.tier || 'Online')}</strong> member. We're glad you're here.`,
          bodyHtml: `<ul style="color:${BRAND.textDim};font-size:15px;line-height:1.7;padding-left:20px;margin:0;"><li>Browse upcoming events</li><li>Join the community chat</li><li>Explore the video library</li></ul>`,
          cta: { label: 'Open the app', url: APP_URL },
        }),
      };
    case 'event_reminder':
      return {
        subject: `Reminder: ${eventName} is tomorrow`,
        html: shell({
          title: `${eventName} \u2014 tomorrow`,
          preheader: `Don't forget: ${eventName} is tomorrow.`,
          intro: `Quick reminder: <strong>${esc(eventName)}</strong> is tomorrow.`,
          bodyHtml: (data.pin ? pinBlock(data.pin) : '') + infoTable([['When', eventDate], ['Where', eventLocation]]),
          cta: { label: 'View event', url: `${APP_URL}/EventDetail?id=${encodeURIComponent(data.event_id || '')}` },
        }),
      };
    case 'check_in_confirmation':
      return {
        subject: `Thanks for coming to ${eventName}`,
        html: shell({
          title: `Thanks for coming, ${userName}.`,
          preheader: `Hope you enjoyed ${eventName}.`,
          intro: `You're checked in for <strong>${esc(eventName)}</strong>. Hope you have a great night.`,
          accent: BRAND.success,
        }),
      };
    case 'task_assigned':
      return {
        subject: `New task: ${taskName}`,
        html: shell({
          title: 'You have a new task',
          preheader: `${actorName} assigned you "${taskName}"`,
          accent: BRAND.warning,
          intro: `<strong>${esc(actorName)}</strong> assigned you a task.`,
          bodyHtml: infoTable([
            ['Task', taskName],
            ['Priority', data.priority ? String(data.priority).toUpperCase() : null],
            ['Due', data.due_time ? new Date(data.due_time).toLocaleString() : null],
            ['Event', data.event_name || null],
            ['Notes', data.notes || null],
          ]),
          cta: { label: 'Open Tasks', url: `${APP_URL}/StaffTasks` },
        }),
      };
    case 'task_completed':
      return {
        subject: `Task completed: ${taskName}`,
        html: shell({
          title: 'Task closed out',
          accent: BRAND.success,
          intro: `<strong>${esc(actorName)}</strong> marked <strong>${esc(taskName)}</strong> complete.`,
          bodyHtml: infoTable([['Task', taskName], ['Completed by', actorName]]),
          cta: { label: 'Open Tasks', url: `${APP_URL}/StaffTasks` },
        }),
      };
    case 'role_changed':
      return {
        subject: `Role updated: ${data.target_name || data.target_email || 'member'}`,
        html: shell({
          title: 'Role change',
          accent: BRAND.warning,
          intro: `<strong>${esc(actorName)}</strong> changed the role of <strong>${esc(data.target_name || data.target_email || 'a member')}</strong>.`,
          bodyHtml: infoTable([
            ['Member', data.target_name || data.target_email],
            ['New role', data.new_role ? String(data.new_role).toUpperCase() : null],
            ['Previous', data.old_role ? String(data.old_role).toUpperCase() : null],
          ]),
        }),
      };
    case 'tier_changed':
      return {
        subject: `Tier updated: ${data.target_name || 'member'}`,
        html: shell({
          title: 'Membership tier changed',
          intro: `<strong>${esc(actorName)}</strong> updated <strong>${esc(data.target_name || data.target_email || 'a member')}</strong>'s tier.`,
          bodyHtml: infoTable([
            ['Member', data.target_name || data.target_email],
            ['New tier', data.new_tier ? String(data.new_tier).toUpperCase() : null],
            ['Previous', data.old_tier ? String(data.old_tier).toUpperCase() : null],
          ]),
        }),
      };
    case 'member_checked_in':
      return {
        subject: `Check-in: ${data.target_name || 'member'} @ ${eventName}`,
        html: shell({
          title: 'Member checked in',
          accent: BRAND.success,
          intro: `<strong>${esc(data.target_name || data.target_email || 'A member')}</strong> just checked in at <strong>${esc(eventName)}</strong>.`,
          bodyHtml: infoTable([
            ['Member', data.target_name || data.target_email],
            ['Event', eventName],
            ['Tier', data.tier || null],
            ['Time', new Date().toLocaleString()],
          ]),
        }),
      };
    case 'guest_added':
      return {
        subject: `Guest added by ${data.target_name || 'member'}`,
        html: shell({
          title: 'Guest checked in',
          accent: BRAND.success,
          intro: `<strong>${esc(data.target_name || 'A member')}</strong> brought a guest to <strong>${esc(eventName)}</strong>.`,
          bodyHtml: infoTable([['Sponsor', data.target_name || data.target_email], ['Guest', data.guest_name], ['Event', eventName]]),
        }),
      };
    case 'comp_added':
      return {
        subject: `Comp added: ${data.guest_name || 'guest'}`,
        html: shell({
          title: 'Comp checked in',
          accent: BRAND.warning,
          intro: `<strong>${esc(actorName)}</strong> added a comp at <strong>${esc(eventName)}</strong>.`,
          bodyHtml: infoTable([
            ['Comp guest', data.guest_name],
            ['Reason', data.reason || null],
            ['Sponsor', data.target_name || null],
            ['Event', eventName],
          ]),
        }),
      };
    case 'admin_alert':
      return {
        subject: data.subject || 'District 216 \u2014 Admin alert',
        html: shell({
          title: data.title || 'Admin alert',
          accent: BRAND.danger,
          intro: data.intro || data.message || '',
          bodyHtml: data.body_html || (data.body ? `<p style="color:${BRAND.textDim};font-size:15px;line-height:1.6;margin:0;">${esc(data.body)}</p>` : ''),
          cta: data.action_url ? { label: data.action_label || 'View', url: data.action_url } : undefined,
        }),
      };
    default:
      return {
        subject: data.subject || 'District 216',
        html: shell({
          title: data.title || data.subject || 'District 216',
          intro: data.intro || '',
          bodyHtml: data.html || (data.body ? `<p style="color:${BRAND.textDim};font-size:15px;line-height:1.6;margin:0;">${esc(data.body)}</p>` : ''),
          cta: data.action_url ? { label: data.action_label || 'Open', url: data.action_url } : undefined,
        }),
      };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const payload = await req.json();
    const { to, type, subject: rawSubject, html: rawHtml, ...data } = payload;
    const RESEND_KEY = Deno.env.get('RESEND_API_KEY') || '';
    const FROM_EMAIL = Deno.env.get('FROM_EMAIL') || 'District 216 <hello@district216.com>';
    const REPLY_TO = Deno.env.get('REPLY_TO_EMAIL') || 'hello@district216.com';

    if (!to) {
      return new Response(JSON.stringify({ error: 'Missing "to"' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    let subject: string;
    let html: string;
    if (rawHtml && rawSubject) {
      subject = rawSubject;
      html = rawHtml;
    } else {
      ({ subject, html } = buildTemplate(type || 'default', { subject: rawSubject, html: rawHtml, ...data }));
    }

    if (!RESEND_KEY) {
      return new Response(JSON.stringify({ success: false, reason: 'RESEND_API_KEY not configured.' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM_EMAIL, to: Array.isArray(to) ? to : [to], subject, html, reply_to: REPLY_TO }),
    });

    const result = await resp.json();
    return new Response(JSON.stringify({ success: resp.ok, ...result }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
