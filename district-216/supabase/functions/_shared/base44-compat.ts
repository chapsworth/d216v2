/**
 * Base44 → Supabase compatibility layer for edge functions.
 *
 * Drop-in replacement for `npm:@base44/sdk@0.8.4`.
 * Exports createClientFromRequest(req) that returns the same shape:
 *   .entities.<Name>.list / filter / get / create / update / delete
 *   .auth.me()
 *   .functions.invoke(name, data)
 *   .integrations.Core.SendEmail({ from_name, to, subject, body })
 *   .asServiceRole.entities / functions / integrations
 */

import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2';

// ── Entity → table name map ─────────────────────────────────
const TABLE_MAP: Record<string, string> = {
  Address: 'addresses',
  Article: 'articles',
  AppSettings: 'app_settings',
  CartItem: 'cart_items',
  ChatMessage: 'chat_messages',
  Comp: 'comps',
  Event: 'events',
  EventCheckIn: 'event_check_ins',
  EventChecklistTask: 'event_checklist_tasks',
  GalleryPhoto: 'gallery_photos',
  GuestEntry: 'guest_entries',
  MediaFile: 'media_files',
  Member: 'members',
  Notification: 'notifications',
  Order: 'orders',
  PaymentMethod: 'payment_methods',
  Product: 'products',
  ProfileUpdate: 'profile_updates',
  RSVP: 'rsvps',
  Subscription: 'subscriptions',
  SubscriptionPlan: 'subscription_plans',
  User: 'users',
  Vendor: 'vendors',
  VendorCheckIn: 'vendor_check_ins',
  Venue: 'venues',
  Video: 'videos',
  Volunteer: 'volunteers',
  VolunteerAssignment: 'volunteer_assignments',
  VolunteerRole: 'volunteer_roles',
  VolunteerShift: 'volunteer_shifts',
  DiscountCode: 'discount_codes',
  TicketRevenue: 'ticket_revenue',
  WpOrder: 'wp_orders',
  WpProduct: 'wp_products',
  WpCoupon: 'wp_coupons',
  CircleSpace: 'circle_spaces',
  CirclePost: 'circle_posts',
};

// ── Helpers ──────────────────────────────────────────────────

function applyFilters(query: any, criteria: Record<string, any>) {
  for (const [key, value] of Object.entries(criteria)) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const [op, val] of Object.entries(value)) {
        switch (op) {
          case '$ne':  query = query.neq(key, val); break;
          case '$gt':  query = query.gt(key, val);  break;
          case '$gte': query = query.gte(key, val); break;
          case '$lt':  query = query.lt(key, val);  break;
          case '$lte': query = query.lte(key, val); break;
          case '$in':  query = query.in(key, val);  break;
        }
      }
    } else {
      query = query.eq(key, value);
    }
  }
  return query;
}

function applySort(query: any, sortField?: string) {
  if (!sortField) return query;
  const descending = sortField.startsWith('-');
  const field = descending ? sortField.slice(1) : sortField;
  return query.order(field, { ascending: !descending });
}

function createEntityMethods(client: SupabaseClient, tableName: string) {
  return {
    async list(sortField?: string, limit?: number) {
      let query = client.from(tableName).select('*');
      query = applySort(query, sortField);
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    async filter(criteria: Record<string, any>, sortField?: string, limit?: number) {
      let query = client.from(tableName).select('*');
      query = applyFilters(query, criteria);
      query = applySort(query, sortField);
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    async get(id: string) {
      const { data, error } = await client.from(tableName).select('*').eq('id', id).single();
      if (error) throw error;
      return data;
    },
    async create(record: Record<string, any>) {
      const { data, error } = await client.from(tableName).insert(record).select().single();
      if (error) throw error;
      return data;
    },
    async update(id: string, updates: Record<string, any>) {
      const { data, error } = await client.from(tableName).update(updates).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    async delete(id: string) {
      const { error } = await client.from(tableName).delete().eq('id', id);
      if (error) throw error;
    },
    async bulkCreate(records: Record<string, any>[]) {
      const { data, error } = await client.from(tableName).insert(records).select();
      if (error) throw error;
      return data || [];
    },
  };
}

function createEntitiesProxy(client: SupabaseClient) {
  const cache: Record<string, any> = {};
  return new Proxy({} as Record<string, any>, {
    get(_, entityName: string) {
      if (cache[entityName]) return cache[entityName];
      const tableName = TABLE_MAP[entityName] || entityName.toLowerCase() + 's';
      cache[entityName] = createEntityMethods(client, tableName);
      return cache[entityName];
    },
  });
}

// ── Email helper ─────────────────────────────────────────────

async function sendEmailViaResend({ from_name, to, subject, body }: {
  from_name?: string; to: string | string[]; subject: string; body: string;
}) {
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!resendKey) throw new Error('RESEND_API_KEY not configured');
  // Default sender is hello@district216.com (verified Resend domain).
  // Override with FROM_EMAIL env var if a different address ever needs to be used.
  const fromEmail = Deno.env.get('FROM_EMAIL') || 'hello@district216.com';
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: `${from_name || 'District 216'} <${fromEmail}>`,
      to: Array.isArray(to) ? to : [to],
      subject,
      html: body,
    }),
  });
  if (!res.ok) throw new Error(`Email send failed: ${await res.text()}`);
  return await res.json();
}

// ── Main export ──────────────────────────────────────────────

export function createClientFromRequest(req: Request) {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

  // Admin client — bypasses RLS
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // User client — respects RLS, uses caller's JWT
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });

  const emailSender = {
    async SendEmail(params: { from_name?: string; to: string; subject: string; body: string }) {
      return sendEmailViaResend(params);
    },
  };

  return {
    entities: createEntitiesProxy(userClient),

    auth: {
      async me() {
        const { data: { user }, error } = await userClient.auth.getUser();
        if (error || !user) throw { status: 401, message: 'Not authenticated' };
        const { data: profile } = await admin.from('users').select('*').eq('id', user.id).single();
        // Also check members table for role (source of truth for most users)
        const { data: memberProfile } = await admin.from('members').select('role').eq('created_by', user.email).single();
        return { 
          id: user.id, 
          email: user.email, 
          ...(profile || {}),
          ...(memberProfile?.role ? { role: memberProfile.role } : {}),
        };
      },
    },

    functions: {
      async invoke(name: string, payload?: any) {
        const { data, error } = await admin.functions.invoke(name, { body: payload ?? {} });
        if (error) throw error;
        return data;
      },
    },

    integrations: {
      Core: emailSender,
    },

    asServiceRole: {
      entities: createEntitiesProxy(admin),
      functions: {
        async invoke(name: string, payload?: any) {
          const { data, error } = await admin.functions.invoke(name, { body: payload ?? {} });
          if (error) throw error;
          return data;
        },
      },
      integrations: {
        Core: emailSender,
      },
    },
  };
}

// ── Fetch with retry (exponential backoff) ───────────────────

export async function fetchWithRetry(
  url: string,
  options?: RequestInit,
  { retries = 3, baseDelay = 1000 } = {},
): Promise<Response> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, options);
      // Retry on 429 / 5xx, but not on 4xx client errors
      if (resp.ok || (resp.status >= 400 && resp.status < 500 && resp.status !== 429)) {
        return resp;
      }
      lastError = new Error(`HTTP ${resp.status}: ${resp.statusText}`);
    } catch (err: any) {
      lastError = err;
    }
    if (attempt < retries) {
      const delay = baseDelay * Math.pow(2, attempt);
      console.log(`[fetchWithRetry] attempt ${attempt + 1} failed, retrying in ${delay}ms…`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastError ?? new Error('fetchWithRetry: all attempts failed');
}
