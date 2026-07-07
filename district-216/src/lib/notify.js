// src/lib/notify.js
// Unified notification helper for District 216 web staff app.
// Mirrors mobile src/lib/notify.ts. Sends push, in-app row, and optional email
// via Supabase edge functions. Non-blocking — failures are swallowed.
import { supabase } from '@/api/supabaseClient';

/**
 * @param {string[]} emails recipient emails
 * @param {object} opts
 * @param {string} opts.title
 * @param {string} opts.body
 * @param {string} [opts.type]      'task'|'task_completed'|'event'|'role'|'tier'|'check_in'|'guest'|'comp'|'admin'|'general'
 * @param {string} [opts.actionUrl] deep link path
 * @param {object} [opts.data]      extra push payload
 * @param {object|null} [opts.email] email-template payload, e.g. { type: 'task_assigned', task_name: '...' }
 * @param {number} [opts.badge=1]   iOS lock-screen badge count
 */
export async function notifyUsers(emails, opts) {
  const recipients = (emails || []).filter(Boolean);
  if (!recipients.length) return { sent: 0 };

  const tasks = [
    supabase.functions.invoke('send-push-notification', {
      body: {
        user_emails: recipients,
        title: opts.title,
        body: opts.body,
        data: opts.data || {},
        badge: opts.badge ?? 1,
        also_create_notification: true,
        notification_type: opts.type || 'general',
        action_url: opts.actionUrl || null,
      },
    }).catch(() => null),
  ];

  if (opts.email) {
    for (const to of recipients) {
      tasks.push(
        supabase.functions.invoke('send-email', { body: { to, ...opts.email } }).catch(() => null)
      );
    }
  }

  await Promise.all(tasks);
  return { sent: recipients.length };
}

async function resolveStaffEmails(roles) {
  const { data } = await supabase.from('users').select('email').in('role', roles);
  return (data || []).map((u) => u.email).filter(Boolean);
}

/** Broadcast to all admins + managers. */
export async function notifyStaff(opts) {
  const emails = await resolveStaffEmails(['admin', 'manager']);
  return notifyUsers(emails, opts);
}

/** Broadcast to all admins, managers, and volunteers. */
export async function notifyAllStaff(opts) {
  const emails = await resolveStaffEmails(['admin', 'manager', 'volunteer']);
  return notifyUsers(emails, opts);
}

/** Admin-only critical alert (sends email by default). */
export async function notifyAdmins(opts) {
  const emails = await resolveStaffEmails(['admin']);
  return notifyUsers(emails, {
    ...opts,
    email: opts.email ?? { type: 'admin_alert', title: opts.title, body: opts.body, action_url: opts.actionUrl },
    badge: opts.badge ?? 2,
  });
}

export default { notifyUsers, notifyStaff, notifyAllStaff, notifyAdmins };
