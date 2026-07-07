// supabase/functions/sync-circle/index.ts
// Syncs Circle.so community members → members table
// Supports both Circle API v1 (legacy) and v2 (current)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

// Circle Admin API v2 — page-based pagination, Bearer auth
// Correct endpoint: https://app.circle.so/api/admin/v2/community_members
async function fetchCircleV2(token: string, communityId: string): Promise<any[]> {
  let allMembers: any[] = [];
  let page = 1;
  while (true) {
    const params = new URLSearchParams({ per_page: '100', page: String(page) });
    if (communityId) params.set('community_id', communityId);
    const url = `https://app.circle.so/api/admin/v2/community_members?${params}`;
    console.log(`Circle v2 fetch: ${url}`);
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Circle v2 ${resp.status}: ${text.substring(0, 200)}`);
    }
    const body = await resp.json();
    const records = body.records || body.data || body.members || body.community_members || [];
    if (!Array.isArray(records) || records.length === 0) break;
    allMembers = allMembers.concat(records);
    // v2 pagination: has_next_page boolean or check if we got a full page
    if (body.has_next_page === false) break;
    if (records.length < 100) break;
    page++;
  }
  return allMembers;
}

// Circle Admin API v1 fallback — page-based pagination, Token auth
async function fetchCircleV1(token: string, communityId: string): Promise<any[]> {
  let page = 1;
  let allMembers: any[] = [];
  while (true) {
    const url = `https://app.circle.so/api/v1/community_members?community_id=${communityId}&per_page=100&page=${page}`;
    console.log(`Circle v1 fetch: ${url}`);
    // Try both Token and Bearer auth formats
    let resp = await fetch(url, { headers: { Authorization: `Token ${token}` } });
    if (!resp.ok || (await resp.clone().text()).includes('unauthorized')) {
      resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    }
    if (!resp.ok) break;
    const data = await resp.json();
    if (data?.status === 'unauthorized' || data?.message?.includes('unauthorized')) break;
    const members = data.community_members || data;
    if (!Array.isArray(members) || members.length === 0) break;
    allMembers = allMembers.concat(members);
    page++;
  }
  return allMembers;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    const admin = createClient(supabaseUrl, serviceKey);
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });

    // Auth check — require authenticated user, auto-promote first admin
    const { data: { user: authUser }, error: authErr } = await userClient.auth.getUser();
    if (authErr || !authUser) {
      return new Response(JSON.stringify({ error: 'Not authenticated' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    // Ensure user has a row in public.profiles; auto-create if missing
    let { data: userProfile } = await admin.from('users').select('role').eq('id', authUser.id).maybeSingle();
    if (!userProfile) {
      const { count } = await admin.from('users').select('id', { count: 'exact', head: true }).eq('role', 'admin');
      const autoRole = (count === 0) ? 'admin' : 'member';
      await admin.from('users').insert({
        id: authUser.id, email: authUser.email,
        full_name: authUser.user_metadata?.full_name || authUser.email,
        role: autoRole,
      });
      userProfile = { role: autoRole };
      console.log(`Auto-created user ${authUser.email} with role ${autoRole}`);
    }
    const role = userProfile?.role || 'member';
    if (!['admin', 'manager'].includes(role)) {
      return new Response(JSON.stringify({ error: 'Unauthorized — admin or manager role required', your_role: role }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Accept both env var names
    const apiKey = Deno.env.get('CIRCLE_SO_API_KEY') || Deno.env.get('CIRCLE_API_TOKEN') || '';
    const communityId = Deno.env.get('CIRCLE_SO_COMMUNITY_ID') || '';

    if (!apiKey) {
      return new Response(JSON.stringify({
        error: 'Circle.so credentials not configured',
        message: 'Set CIRCLE_SO_API_KEY and CIRCLE_SO_COMMUNITY_ID as Supabase secrets',
      }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Try v2 first, fall back to v1
    let circleMembers: any[] = [];
    let apiVersion = 'v2';
    console.log(`Fetching from Circle.so community: ${communityId}`);
    try {
      circleMembers = await fetchCircleV2(apiKey, communityId);
    } catch (v2Error: any) {
      console.log(`Circle v2 failed (${v2Error.message}), falling back to v1`);
      apiVersion = 'v1';
      circleMembers = await fetchCircleV1(apiKey, communityId);
    }
    console.log(`Found ${circleMembers.length} members via Circle ${apiVersion}`);

    let synced = 0;
    let created = 0;
    let updated = 0;

    for (const cm of circleMembers) {
      try {
        const email = (cm.email || cm.user_email || '')?.toLowerCase();
        if (!email) continue;

        const fullName = cm.name || cm.display_name ||
          `${cm.first_name || ''} ${cm.last_name || ''}`.trim() || email;
        const bio = cm.bio || cm.headline || cm.about || '';
        const interests = cm.tag_list || cm.tags || [];
        const avatar = cm.avatar_url || cm.profile_image_url || cm.image_url || '';

        // Upsert into members table
        const { data: existingMember } = await admin
          .from('members')
          .select('id')
          .or(`user_email.eq.${email},created_by.eq.${email}`)
          .maybeSingle();

        const memberData = {
          full_name: fullName,
          name: fullName,
          circle_so_id: String(cm.id),
          bio,
          interests,
          avatar_url: avatar,
          profile_photo_url: avatar,
          last_sync_date: new Date().toISOString(),
        };

        if (existingMember) {
          await admin.from('members').update(memberData).eq('id', existingMember.id);
          updated++;
        } else {
          await admin.from('members').insert({
            user_email: email,
            created_by: email,
            ...memberData,
            joined_date: cm.created_at || new Date().toISOString(),
          });
          created++;
        }

        // Update profiles table if the auth user exists
        const { data: userRow } = await admin
          .from('users')
          .select('id')
          .eq('email', email)
          .maybeSingle();
        if (userRow) {
          await admin.from('users').update({
            full_name: fullName,
          }).eq('id', userRow.id);
        }

        synced++;
      } catch (memberError: any) {
        console.error(`Error syncing Circle member:`, memberError.message);
      }
    }

    return new Response(
      JSON.stringify({ success: true, api_version: apiVersion, synced, created, updated, total: circleMembers.length,
        message: `Synced ${synced} members from Circle.so ${apiVersion} (${created} created, ${updated} updated)` }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('Circle.so sync error:', err);
    return new Response(
      JSON.stringify({ error: err.message, details: 'Check edge function logs for more info' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
