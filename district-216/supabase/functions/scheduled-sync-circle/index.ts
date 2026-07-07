import { createClient } from 'npm:@supabase/supabase-js@2';
import { createClientFromRequest } from '../_shared/base44-compat.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Circle Admin API v2 (page-based pagination, Bearer auth)
// Endpoint: https://app.circle.so/api/admin/v2/community_members
// Response shape: { page, per_page, has_next_page, count, page_count, records: [...] }
async function fetchCircleV2(token: string, communityId: string): Promise<any[]> {
  let allMembers: any[] = [];
  let page = 1;
  while (true) {
    const params = new URLSearchParams({ per_page: '100', page: String(page) });
    if (communityId) params.set('community_id', communityId);
    const resp = await fetch(`https://app.circle.so/api/admin/v2/community_members?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) throw new Error(`Circle admin v2 ${resp.status}: ${resp.statusText}`);
    const body = await resp.json();
    const records = body.records || body.data || body.members || body.community_members || [];
    if (!Array.isArray(records) || records.length === 0) break;
    allMembers = allMembers.concat(records);
    if (body.has_next_page === true) { page++; continue; }
    if (body.page_count && page < body.page_count) { page++; continue; }
    break;
  }
  return allMembers;
}

// Circle API v1 fallback (page-based pagination, Token auth)
async function fetchCircleV1(token: string, communityId: string): Promise<any[]> {
  let page = 1;
  let allMembers: any[] = [];
  while (true) {
    const url = `https://app.circle.so/api/v1/community_members?community_id=${communityId}&per_page=100&page=${page}`;
    const resp = await fetch(url, { headers: { Authorization: `Token ${token}` } });
    if (!resp.ok) break;
    const data = await resp.json();
    const members = data.community_members || data;
    if (!Array.isArray(members) || members.length === 0) break;
    allMembers = allMembers.concat(members);
    page++;
  }
  return allMembers;
}

// This function is designed to be called by a cron job or scheduler
Deno.serve(async (req) => {
  const startedAt = Date.now();
  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const logSyncRun = async (args: Record<string, unknown>) => {
    try {
      await adminClient.rpc('log_sync_run', args);
    } catch (e) {
      console.error('log_sync_run failed:', e);
    }
  };

  try {
    const base44 = createClientFromRequest(req);

    // Validate caller: cron header / cron-secret-as-bearer / service-role bearer (legacy or sb_secret_) / authenticated admin
    const cronSecret = Deno.env.get('CRON_SECRET') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const providedCronHdr = req.headers.get('x-cron-secret') || '';
    const authHeader = req.headers.get('Authorization') || '';

    let isAuthorized =
      (cronSecret && providedCronHdr === cronSecret) ||
      (cronSecret && authHeader === `Bearer ${cronSecret}`) ||
      (serviceRoleKey && authHeader === `Bearer ${serviceRoleKey}`);

    // Fallback: decode JWT and accept any service_role token (legacy SRK)
    if (!isAuthorized && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.slice(7);
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
          if (payload.role === 'service_role') isAuthorized = true;
        }
      } catch (_) { /* not a JWT — ignore */ }
    }

    // Fallback: authenticated admin user
    if (!isAuthorized && authHeader.startsWith('Bearer ')) {
      try {
        const user = await base44.auth.me();
        if (user && user.role === 'admin') isAuthorized = true;
      } catch (_) { /* ignore */ }
    }

    if (!isAuthorized) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = Deno.env.get('CIRCLE_SO_API_KEY') || '';
    const communityId = Deno.env.get('CIRCLE_SO_COMMUNITY_ID') || '';

    if (!apiKey) {
      return Response.json({ 
        error: 'Circle.so credentials not configured',
        message: 'Please set CIRCLE_SO_API_KEY and CIRCLE_SO_COMMUNITY_ID in settings'
      }, { status: 400 });
    }

    // Try v2 first, fall back to v1
    let allMembers: any[] = [];
    let apiVersion = 'v2';
    try {
      allMembers = await fetchCircleV2(apiKey, communityId);
    } catch (v2Error) {
      console.log(`Circle v2 failed (${v2Error.message}), falling back to v1`);
      apiVersion = 'v1';
      allMembers = await fetchCircleV1(apiKey, communityId);
    }

    let synced = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const cm of allMembers) {
      try {
        const memberEmail = (cm.email || cm.user_email || '')?.toLowerCase();
        
        if (!memberEmail) {
          skipped++;
          continue;
        }

        const existingUsers = await base44.asServiceRole.entities.User.filter({ 
          email: memberEmail 
        });

        const fullName = cm.name || cm.display_name ||
          `${cm.first_name || ''} ${cm.last_name || ''}`.trim() || memberEmail;

        // Flatten profile fields (Headline, Bio, Location, socials, etc.)
        const fpf = cm.flattened_profile_fields || {};
        const profileField = (k: string) => {
          if (typeof fpf[k] === 'string' && fpf[k]) return fpf[k];
          const f = (cm.profile_fields || []).find((pf: any) => pf?.key === k);
          const v = f?.community_member_profile_field;
          return v?.text || v?.textarea || v?.display_value || null;
        };

        const bio = profileField('bio') || cm.bio || cm.headline || cm.about || null;
        const memberTags: string[] = Array.isArray(cm.member_tags)
          ? cm.member_tags.map((t: any) => t?.name || t?.label || t).filter(Boolean)
          : [];
        const interests: string[] = Array.from(new Set([
          ...(Array.isArray(cm.tag_list) ? cm.tag_list : []),
          ...(Array.isArray(cm.tags) ? cm.tags : []),
          ...memberTags,
        ].map((t: any) => String(t).trim()).filter(Boolean)));

        const circleProfile = {
          id: cm.id,
          public_uid: cm.public_uid || null,
          profile_url: cm.profile_url || null,
          first_name: cm.first_name || null,
          last_name: cm.last_name || null,
          name: cm.name || null,
          email: cm.email || null,
          headline: profileField('headline') || cm.headline || null,
          bio,
          location: profileField('location') || cm.location || null,
          website: profileField('website') || null,
          twitter: profileField('twitter_url') || null,
          facebook: profileField('facebook_url') || null,
          instagram: profileField('instagram_url') || null,
          linkedin: profileField('linkedin_url') || null,
          profession: profileField('profession') || null,
          company: profileField('company') || null,
          birthday: profileField('birthday') || null,
          expertise: profileField('expertise') || null,
          membership_type: profileField('membership_types') || null,
          avatar_url: cm.avatar_url || cm.profile_image_url || cm.image_url || null,
          last_seen_at: cm.last_seen_at || null,
          profile_confirmed_at: cm.profile_confirmed_at || null,
          accepted_invitation: cm.accepted_invitation || null,
          created_at: cm.created_at || null,
          updated_at: cm.updated_at || null,
          active: cm.active ?? null,
          posts_count: cm.posts_count ?? 0,
          comments_count: cm.comments_count ?? 0,
          gamification_stats: cm.gamification_stats || null,
          tags: interests,
          synced_at: new Date().toISOString(),
        };

        const memberData = {
          circle_so_id: String(cm.id),
          last_sync_date: new Date().toISOString(),
          bio: bio || '',
          interests,
          profile_photo_url: cm.avatar_url || cm.profile_image_url || cm.image_url || '',
          circle_profile: circleProfile,
        };

        if (existingUsers && existingUsers.length > 0) {
          const existingUser = existingUsers[0];
          
          if (existingUser.circle_so_id !== String(cm.id)) {
            await base44.asServiceRole.entities.User.update(existingUser.id, {
              circle_so_id: String(cm.id)
            });
          }

          const existingMembers = await base44.asServiceRole.entities.Member.filter({ 
            created_by: existingUser.email 
          });
          
          if (existingMembers && existingMembers.length > 0) {
            await base44.asServiceRole.entities.Member.update(existingMembers[0].id, memberData);
            updated++;
          } else {
            // CRITICAL: include created_by + email so the next sync's lookup
            // (Member.filter({ created_by })) finds this row instead of
            // creating yet another duplicate.
            await base44.asServiceRole.entities.Member.create({
              ...memberData,
              created_by: existingUser.email,
              email: existingUser.email,
              full_name: fullName,
            });
            created++;
          }
        } else {
          skipped++;
          console.log(`User not found for Circle.so member: ${memberEmail}`);
        }

        synced++;
      } catch (memberError) {
        console.error(`Error syncing Circle.so member:`, memberError);
      }
    }

    console.log(`Circle.so scheduled sync (${apiVersion}) completed: ${synced} processed, ${created} created, ${updated} updated, ${skipped} skipped`);

    await logSyncRun({
      p_source: 'cron-circle',
      p_status: 'success',
      p_trigger: 'cron',
      p_duration_ms: Date.now() - startedAt,
      p_records_seen: allMembers.length,
      p_records_created: created,
      p_records_updated: updated,
      p_records_failed: skipped,
      p_details: { api_version: apiVersion, skipped },
    });

    return Response.json({ 
      success: true,
      scheduled: true,
      api_version: apiVersion,
      synced,
      created,
      updated,
      skipped,
      timestamp: new Date().toISOString(),
      message: `Scheduled Circle.so sync completed: ${synced} members processed`
    });

  } catch (error) {
    console.error('Scheduled Circle.so sync error:', error);
    await logSyncRun({
      p_source: 'cron-circle',
      p_status: 'failure',
      p_trigger: 'cron',
      p_duration_ms: Date.now() - startedAt,
      p_error: String(error?.message || error),
    });
    return Response.json({ 
      error: error.message,
      details: 'Check server logs for more information'
    }, { status: 500 });
  }
});