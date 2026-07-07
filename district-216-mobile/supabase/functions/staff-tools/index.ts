// supabase/functions/staff-tools/index.ts
// Admin-only tooling for D216 staff:
//   - action: 'impersonate'    → returns a magic link for a STAFF target
//   - action: 'staff_backfill' → ensures every users-table row with role in
//                                ('admin','manager','volunteer') also exists
//                                in auth.users so they can log in
//   - action: 'bulk_set_role'  → array of {email, role} → upserts public.users
//   - action: 'bulk_set_tier'  → array of {email, tier} → updates members.tier
//
// Auth: caller MUST be admin (verified via JWT user_metadata.role).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const STAFF_ROLES = new Set(['admin', 'manager', 'volunteer']);
const TIERS = new Set(['online', 'tdh', 'marquee', 'business']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // Verify caller is admin (or a service-role JWT, which trumps everything)
  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace('Bearer ', '');
  if (!token) return json({ error: 'auth required' }, 401);
  let isServiceRole = false;
  try {
    const payload = JSON.parse(atob(token.split('.')[1] || ''));
    isServiceRole = payload?.role === 'service_role';
  } catch { /* ignore */ }
  if (!isServiceRole) {
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const { data: { user } } = await userClient.auth.getUser();
    const role = user?.user_metadata?.role || user?.app_metadata?.role || '';
    if (role !== 'admin') return json({ error: 'admin role required' }, 403);
  }

  let body: any = {};
  try { body = await req.json(); } catch { /* */ }

  const action = String(body?.action || '');

  try {
    switch (action) {
      case 'impersonate': {
        const email = String(body.email || '').toLowerCase().trim();
        if (!email) return json({ error: 'email required' }, 400);
        // Only allow impersonating STAFF (not arbitrary members) — safer.
        const { data: row } = await admin.from('users').select('email, role').eq('email', email).maybeSingle();
        if (!row || !STAFF_ROLES.has(row.role)) {
          return json({ error: 'target is not staff' }, 403);
        }
        const { data: link, error } = await admin.auth.admin.generateLink({
          type: 'magiclink',
          email,
        });
        if (error) throw error;
        return json({
          success: true,
          email,
          role: row.role,
          action_link: link?.properties?.action_link || null,
          email_otp: link?.properties?.email_otp || null,
          hashed_token: link?.properties?.hashed_token || null,
        });
      }

      case 'staff_backfill': {
        // Source of truth = members table (where staff currently live by role).
        // For each staff member, ensure (a) auth.users entry exists,
        // (b) public.users row exists with that auth uid.
        const desired = Array.isArray(body.targets) && body.targets.length
          ? body.targets // [{email, role, full_name}]
          : null;

        let staff: Array<{ email: string; role: string; full_name?: string }> = [];
        if (desired) {
          staff = desired.map((t: any) => ({
            email: String(t.email || '').toLowerCase().trim(),
            role: String(t.role || '').toLowerCase().trim(),
            full_name: t.full_name || null,
          })).filter((t) => t.email && STAFF_ROLES.has(t.role));
        } else {
          // pull from members table (current staff truth)
          const { data: rows, error } = await admin
            .from('members')
            .select('email, role, full_name')
            .in('role', ['admin', 'manager', 'volunteer']);
          if (error) throw error;
          staff = (rows || []).map((r: any) => ({
            email: (r.email || '').toLowerCase(),
            role: r.role,
            full_name: r.full_name,
          })).filter((r) => !!r.email);
        }

        const { data: { users: authUsers } } = await admin.auth.admin.listUsers({ perPage: 1000 } as any);
        const byEmail = new Map((authUsers || []).map((u: any) => [u.email?.toLowerCase(), u]));

        const created: string[] = [];
        const updated: string[] = [];
        const errors: any[] = [];
        for (const s of staff) {
          let authId: string;
          const existing = byEmail.get(s.email);
          if (existing) {
            await admin.auth.admin.updateUserById(existing.id, {
              user_metadata: { ...(existing.user_metadata || {}), role: s.role, full_name: s.full_name || s.email },
            });
            authId = existing.id;
            updated.push(s.email);
          } else {
            const { data: nu, error: createErr } = await admin.auth.admin.createUser({
              email: s.email,
              email_confirm: true,
              user_metadata: { role: s.role, full_name: s.full_name || s.email },
            });
            if (createErr || !nu?.user) {
              errors.push({ email: s.email, error: createErr?.message });
              continue;
            }
            authId = nu.user.id;
            created.push(s.email);
          }
          // Upsert into public.users with the auth uid
          const { data: existingRow } = await admin.from('users').select('id').eq('email', s.email).maybeSingle();
          if (existingRow) {
            await admin.from('users').update({
              id: authId,
              role: s.role,
              full_name: s.full_name || s.email,
              updated_date: new Date().toISOString(),
            }).eq('email', s.email);
          } else {
            await admin.from('users').insert({
              id: authId,
              email: s.email,
              role: s.role,
              full_name: s.full_name || s.email,
            });
          }
        }
        return json({ success: true, total: staff.length, created, updated, errors });
      }

      case 'bulk_set_role': {
        const rows = Array.isArray(body.rows) ? body.rows : [];
        const out: any[] = [];
        for (const r of rows) {
          const email = String(r.email || '').toLowerCase().trim();
          const role = String(r.role || '').toLowerCase().trim();
          if (!email || !STAFF_ROLES.has(role)) {
            out.push({ email, ok: false, error: 'invalid email/role' });
            continue;
          }
          const { error } = await admin.rpc('admin_set_user_role', { p_email: email, p_role: role });
          out.push({ email, role, ok: !error, error: error?.message || null });
        }
        return json({ success: true, results: out });
      }

      case 'bulk_set_tier': {
        const rows = Array.isArray(body.rows) ? body.rows : [];
        const out: any[] = [];
        for (const r of rows) {
          const email = String(r.email || '').toLowerCase().trim();
          const tier = String(r.tier || '').toLowerCase().trim();
          if (!email || !TIERS.has(tier)) {
            out.push({ email, ok: false, error: 'invalid email/tier' });
            continue;
          }
          const { error } = await admin
            .from('members')
            .update({ membership_tier: tier, updated_date: new Date().toISOString() })
            .eq('email', email);
          out.push({ email, tier, ok: !error, error: error?.message || null });
        }
        return json({ success: true, results: out });
      }

      default:
        return json({ error: `unknown action: ${action}` }, 400);
    }
  } catch (e: any) {
    return json({ error: e?.message || String(e) }, 500);
  }
});

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
