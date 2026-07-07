// src/lib/notify.ts
// Unified notification helper for District 216 staff app.
//
// Every staff-relevant action should call ONE of these helpers — they
// guarantee the recipient gets:
//   1. A push notification (Expo Push, lock-screen, sound, badge)
//   2. An in-app notification row (notifications table, NotificationsScreen)
//   3. A branded HTML email (send-email edge fn) when high-priority
//
// All three are wired through Supabase edge functions:
//   send-push-notification (also creates in-app rows when also_create_notification=true)
//   send-email             (branded templates)
//
// Use `notifyStaff()` to broadcast to all admins+managers, `notifyUsers()` to
// target specific emails, and `notifyAdmins()` for admin-only alerts.

import { supabase } from '../api/supabase';

type NotifyType =
  | 'task' | 'task_completed'
  | 'event' | 'role' | 'tier'
  | 'check_in' | 'guest' | 'comp'
  | 'admin' | 'general';

interface NotifyOptions {
  /** Notification body (push body + in-app message). */
  body: string;
  /** Notification title (push title + in-app title). */
  title: string;
  /** notifications.type — drives the icon in NotificationsScreen. */
  type?: NotifyType;
  /** Deep-link path inside the app, e.g. "/StaffTasks". */
  actionUrl?: string;
  /** Extra data delivered in push payload (deep link target etc). */
  data?: Record<string, any>;
  /** Also send a branded HTML email. Pass an email-template payload. */
  email?: {
    type: string;
    [k: string]: any;
  } | null;
  /** Badge count for iOS lock screen (default 1). */
  badge?: number;
}

/**
 * Send to a specific list of staff/member emails.
 * Creates push + in-app row for each. Sends one email per recipient if `email` provided.
 */
export async function notifyUsers(emails: string[], opts: NotifyOptions) {
  const recipients = (emails || []).filter(Boolean);
  if (!recipients.length) return { sent: 0 };

  const tasks: Promise<any>[] = [];

  // Push + in-app
  tasks.push(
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
    }).catch(() => null)
  );

  // Email blast
  if (opts.email) {
    for (const to of recipients) {
      tasks.push(
        supabase.functions.invoke('send-email', {
          body: { to, ...opts.email },
        }).catch(() => null)
      );
    }
  }

  await Promise.all(tasks);
  return { sent: recipients.length };
}

/** Resolve all admins+managers (and optionally volunteers) → emails. */
async function resolveStaffEmails(roles: string[]): Promise<string[]> {
  const { data } = await supabase
    .from('users')
    .select('email')
    .in('role', roles);
  return (data || []).map((u: any) => u.email).filter(Boolean);
}

/** Broadcast to ALL admins + managers. */
export async function notifyStaff(opts: NotifyOptions) {
  const emails = await resolveStaffEmails(['admin', 'manager']);
  return notifyUsers(emails, opts);
}

/** Broadcast to ALL admins, managers, and volunteers. */
export async function notifyAllStaff(opts: NotifyOptions) {
  const emails = await resolveStaffEmails(['admin', 'manager', 'volunteer']);
  return notifyUsers(emails, opts);
}

/** Admin-only critical alert (also sends email by default). */
export async function notifyAdmins(opts: NotifyOptions) {
  const emails = await resolveStaffEmails(['admin']);
  return notifyUsers(emails, {
    ...opts,
    email: opts.email ?? { type: 'admin_alert', title: opts.title, body: opts.body, action_url: opts.actionUrl },
    badge: opts.badge ?? 2,
  });
}

export default { notifyUsers, notifyStaff, notifyAllStaff, notifyAdmins };
