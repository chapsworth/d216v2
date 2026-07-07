/**
 * Supabase client for District 216.
 * 
 * Usage: import { supabase } from "@/api/supabaseClient";
 * Then use supabase.from('table_name')... for all database operations.
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ── Entity → table mapping ──────────────────────────────────
const TABLE_MAP = {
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
  MessageThread: 'message_threads',
  Notification: 'notifications',
  NotificationPreference: 'notification_preferences',
  NotificationTemplate: 'notification_templates',
  PushToken: 'push_tokens',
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
};

// ── Filter helpers ───────────────────────────────────────────

function applyFilters(query, criteria) {
  for (const [key, value] of Object.entries(criteria)) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      // MongoDB-style operators
      for (const [op, val] of Object.entries(value)) {
        switch (op) {
          case '$ne':  query = query.neq(key, val); break;
          case '$gt':  query = query.gt(key, val);  break;
          case '$gte': query = query.gte(key, val); break;
          case '$lt':  query = query.lt(key, val);  break;
          case '$lte': query = query.lte(key, val); break;
          case '$in':  query = query.in(key, val);  break;
          default: break;
        }
      }
    } else {
      query = query.eq(key, value);
    }
  }
  return query;
}

function applySort(query, sortField) {
  if (!sortField) return query;
  const descending = sortField.startsWith('-');
  const field = descending ? sortField.slice(1) : sortField;
  return query.order(field, { ascending: !descending });
}

// ── Entity CRUD factory ──────────────────────────────────────

function createEntityMethods(client, tableName) {
  return {
    async list(sortField, limit) {
      let query = client.from(tableName).select('*');
      query = applySort(query, sortField);
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },

    async filter(criteria, sortField, limit) {
      let query = client.from(tableName).select('*');
      query = applyFilters(query, criteria);
      query = applySort(query, sortField);
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },

    async get(id) {
      const { data, error } = await client
        .from(tableName)
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },

    async create(record) {
      const { data, error } = await client
        .from(tableName)
        .insert(record)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async update(id, updates) {
      const { data, error } = await client
        .from(tableName)
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async delete(id) {
      const { error } = await client
        .from(tableName)
        .delete()
        .eq('id', id);
      if (error) throw error;
    },

    async bulkCreate(records) {
      const { data, error } = await client
        .from(tableName)
        .insert(records)
        .select();
      if (error) throw error;
      return data || [];
    },
  };
}

// ── Entities proxy (lazy creates methods per entity name) ────

function createEntitiesProxy(client) {
  const cache = {};
  return new Proxy({}, {
    get(_, entityName) {
      if (entityName === 'Query') return {};
      if (cache[entityName]) return cache[entityName];
      const tableName = TABLE_MAP[entityName];
      if (!tableName) {
        console.warn(`[D216] Unknown entity: ${entityName}`);
        return createEntityMethods(client, entityName);
      }
      cache[entityName] = createEntityMethods(client, tableName);
      return cache[entityName];
    },
  });
}

// ── Auth adapter ─────────────────────────────────────────────

const auth = {
  async me() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) throw { status: 401, message: 'Not authenticated' };
    // Merge Supabase auth user with profile from users table
    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();
    return { id: user.id, email: user.email, ...(profile || {}) };
  },

  async updateMe(updates) {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw { status: 401, message: 'Not authenticated' };
    if (updates.full_name) {
      await supabase.auth.updateUser({ data: { full_name: updates.full_name } });
    }
    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  logout(redirectUrl) {
    supabase.auth.signOut();
    if (redirectUrl) {
      window.location.href = redirectUrl;
    }
  },

  redirectToLogin(returnUrl) {
    const params = returnUrl ? `?redirect=${encodeURIComponent(returnUrl)}` : '';
    window.location.href = `/Login${params}`;
  },
};

// ── Functions adapter ────────────────────────────────────────

// Map camelCase function names → kebab-case Supabase Edge Function names.
// Only includes entries where the kebab-case version is actually deployed.
// processPayment, expireCheckIns, sendEventReminders are still only available
// under their camelCase slugs and pass through unchanged.
const FN_MAP = {
  syncWordPress: 'sync-wordpress',
  syncCircleSo: 'sync-circle',
  syncEventbrite: 'sync-eventbrite',
  syncHumanitix: 'sync-humanitix',
  scheduledSyncCircle: 'scheduled-sync-circle',
  scheduledSyncTickets: 'scheduled-sync-tickets',
  sendBulkVolunteerMessage: 'send-bulk-volunteer-message',
  sendVolunteerReminders: 'send-volunteer-reminders',
  sendEmail: 'send-email',
  conciergeChat: 'concierge-chat',
  sendPushNotification: 'send-push-notification',
  adminSetup: 'admin-setup',
};

const functions = {
  async invoke(name, payload) {
    const fnName = FN_MAP[name] || name;
    const { data, error } = await supabase.functions.invoke(fnName, {
      body: payload ?? {},
    });
    if (error) throw error;
    return data;
  },
};

// ── Integrations adapter ─────────────────────────────────────

const integrations = {
  Core: {
    async SendEmail(params) {
      return functions.invoke('sendEmail', params);
    },

    async UploadFile({ file }) {
      const fileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const { data, error } = await supabase.storage
        .from('uploads')
        .upload(fileName, file);
      if (error) throw error;
      const { data: { publicUrl } } = supabase.storage
        .from('uploads')
        .getPublicUrl(data.path);
      return { file_url: publicUrl };
    },

    async InvokeLLM() { throw new Error('InvokeLLM not available'); },
    async SendSMS() { throw new Error('SendSMS not available'); },
    async GenerateImage() { throw new Error('GenerateImage not available'); },
    async ExtractDataFromUploadedFile() { throw new Error('Not available'); },
  },
};

// ── Legacy base44 wrapper removed ────────────────────────────
// All code now uses `supabase` directly via `import { supabase } from "@/api/supabaseClient";`
