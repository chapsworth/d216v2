import { createClient, SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config';

// ── Supabase client ──────────────────────────────────────────
export const supabase: SupabaseClient = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  }
);

// ── Table-name mapping (PascalCase entity → snake_case table) ──
const TABLE_MAP: Record<string, string> = {
  Event: 'events',
  Member: 'members',
  RSVP: 'rsvps',
  EventCheckIn: 'event_check_ins',
  Volunteer: 'volunteers',
  Comp: 'comps',
  GuestEntry: 'guest_entries',
  VendorCheckIn: 'vendor_check_ins',
  Vendor: 'vendors',
  EventChecklistTask: 'event_checklist_tasks',
  Notification: 'notifications',
  NotificationPreference: 'notification_preferences',
  NotificationTemplate: 'notification_templates',
  PushToken: 'push_tokens',
  AppSettings: 'app_settings',
  VolunteerRole: 'volunteer_roles',
  VolunteerShift: 'volunteer_shifts',
  VolunteerAssignment: 'volunteer_assignments',
  Venue: 'venues',
  Article: 'articles',
  ChatMessage: 'chat_messages',
  MessageThread: 'message_threads',
  MediaFile: 'media_files',
  Order: 'orders',
  Video: 'videos',
  Subscription: 'subscriptions',
  SubscriptionPlan: 'subscription_plans',
  Address: 'addresses',
  PaymentMethod: 'payment_methods',
  CartItem: 'cart_items',
  Product: 'products',
  GalleryPhoto: 'gallery_photos',
  ProfileUpdate: 'profile_updates',
  User: 'users',
};

// ── Edge-function name mapping (camelCase → kebab-case) ──
const FN_MAP: Record<string, string> = {
  syncWordPress: 'sync-wordpress',
  syncCircleSo: 'sync-circle',
  syncEventbrite: 'sync-eventbrite',
  syncHumanitix: 'sync-humanitix',
  scheduledSyncCircle: 'scheduled-sync-circle',
  sendBulkVolunteerMessage: 'send-bulk-volunteer-message',
  sendEmail: 'send-email',
  sendVolunteerReminders: 'send-volunteer-reminders',
  sendEventReminders: 'send-event-reminders',
  processPayment: 'process-payment',
  conciergeChat: 'concierge-chat',
  sendPushNotification: 'send-push-notification',
};

// ── Sort-string parser ───────────────────────────────────────
function parseSortBy(sortBy: string) {
  if (sortBy.startsWith('-')) {
    return { column: sortBy.slice(1), ascending: false };
  }
  return { column: sortBy, ascending: true };
}

// ── Strip undefined values; convert empty-string timestamps to null ──
// Postgres rejects '' for TIMESTAMPTZ/DATE columns ("invalid input syntax").
// Keys ending in _date, _time, _at are assumed to be temporal.
const TIMESTAMP_KEY_RE = /(_date|_time|_at|^date$)$/i;
function cleanPayload(data: Record<string, any>): Record<string, any> {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, v === '' && TIMESTAMP_KEY_RE.test(k) ? null : v])
  );
}

// ── Enrich schema cache errors with actionable message ───────
function wrapSchemaError(error: any): never {
  if (error?.message?.includes('schema cache')) {
    const match = error.message.match(/find the '(\w+)' column of '(\w+)'/);
    const col = match?.[1] ?? '?';
    const tbl = match?.[2] ?? '?';
    throw new Error(
      `DB column '${col}' missing from '${tbl}'. Run migration 014_master_schema_fix.sql in Supabase SQL Editor.`
    );
  }
  throw error;
}

// ── MongoDB-style filter → Supabase query ────────────────────
function applyFilters(
  query: any,
  criteria: Record<string, any>,
): any {
  for (const [key, value] of Object.entries(criteria)) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      if ('$ne' in value) query = query.neq(key, value.$ne);
      if ('$gt' in value) query = query.gt(key, value.$gt);
      if ('$gte' in value) query = query.gte(key, value.$gte);
      if ('$lt' in value) query = query.lt(key, value.$lt);
      if ('$lte' in value) query = query.lte(key, value.$lte);
      if ('$in' in value) query = query.in(key, value.$in);
    } else {
      query = query.eq(key, value);
    }
  }
  return query;
}

// ── Entity API factory ───────────────────────────────────────
interface EntityAPI {
  list: (sortBy?: string, limit?: number) => Promise<any[]>;
  filter: (criteria: Record<string, any>) => Promise<any[]>;
  create: (data: Record<string, any>) => Promise<any>;
  update: (id: string, data: Record<string, any>) => Promise<any>;
  delete: (id: string) => Promise<void>;
  get: (id: string) => Promise<any>;
}

async function currentUserEmail(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  return user?.email ?? null;
}

function createEntityAPI(entityName: string): EntityAPI {
  const table = TABLE_MAP[entityName] || entityName.toLowerCase() + 's';

  return {
    list: async (sortBy?: string, limit?: number) => {
      let q = supabase.from(table).select('*');
      if (sortBy) {
        const { column, ascending } = parseSortBy(sortBy);
        q = q.order(column, { ascending });
      }
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },

    filter: async (criteria: Record<string, any>) => {
      let q = supabase.from(table).select('*');
      q = applyFilters(q, criteria);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },

    create: async (record: Record<string, any>) => {
      const email = await currentUserEmail();
      const row: Record<string, any> = cleanPayload({ ...record });
      if (!row.created_by && email) row.created_by = email;
      if (!row.created_date) row.created_date = new Date().toISOString();

      const { data, error } = await supabase.from(table).insert(row).select().single();
      if (error) wrapSchemaError(error);
      return data;
    },

    update: async (id: string, changes: Record<string, any>) => {
      const { data, error } = await supabase
        .from(table)
        .update(cleanPayload(changes))
        .eq('id', id)
        .select()
        .single();
      if (error) wrapSchemaError(error);
      return data;
    },

    delete: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) wrapSchemaError(error);
    },

    get: async (id: string) => {
      const { data, error } = await supabase.from(table).select('*').eq('id', id).single();
      if (error) wrapSchemaError(error);
      return data;
    },
  };
}

// ── Build the entities map ───────────────────────────────────
const entityNames = Object.keys(TABLE_MAP);
const entities: Record<string, EntityAPI> = {};
for (const name of entityNames) {
  entities[name] = createEntityAPI(name);
}

// ── Public client (drop-in replacement) ──────────────────────
export const base44 = {
  /** Restore persisted session — called once on app launch */
  init: async () => {
    // Supabase JS automatically restores the session from AsyncStorage.
    // This is a no-op kept for interface compatibility.
  },

  entities,

  auth: {
    me: async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) {
        throw { response: { status: 401 } };
      }
      // Merge profile data (role, full_name, etc.)
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();
      return { ...user, ...(profile ?? {}), email: user.email };
    },

    logout: async () => {
      await supabase.auth.signOut();
    },

    getToken: () => {
      // Sync check — used only in init guard; Supabase manages tokens internally
      return 'supabase-managed';
    },

    setToken: async (_t: string) => {
      // No-op: Supabase manages its own session tokens via AsyncStorage.
    },
  },

  functions: {
    invoke: async (name: string, data?: any) => {
      const fnName = FN_MAP[name] || name;
      const { data: result, error } = await supabase.functions.invoke(fnName, {
        body: data || {},
      });
      if (error) {
        // Try to extract the actual error from the edge function response
        let detail = error.message || 'Unknown error';
        try {
          if ((error as any).context?.json) {
            const body = await (error as any).context.json();
            detail = body?.error || body?.message || detail;
          }
        } catch {}
        throw new Error(detail);
      }
      return { data: result };
    },
  },

  integrations: {
    Core: {
      SendEmail: async (data: any) => {
        const { data: result, error } = await supabase.functions.invoke('send-email', {
          body: data,
        });
        if (error) throw error;
        return result;
      },
      SendSMS: async (data: any) => {
        const { data: result, error } = await supabase.functions.invoke('send-sms', {
          body: data,
        });
        if (error) throw error;
        return result;
      },
      InvokeLLM: async (data: any) => {
        const { data: result, error } = await supabase.functions.invoke('invoke-llm', {
          body: data,
        });
        if (error) throw error;
        return result;
      },
    },
  },

  asServiceRole: {
    entities: {
      User: createEntityAPI('User'),
    },
  },
};
