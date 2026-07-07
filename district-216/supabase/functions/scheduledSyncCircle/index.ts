import { createClient } from 'npm:@supabase/supabase-js@2';
import { createClientFromRequest } from '../_shared/base44-compat.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Circle API v2 (cursor-based pagination, Bearer auth)
async function fetchCircleV2(token: string, communityId: string): Promise<any[]> {
  let allMembers: any[] = [];
  let cursor: string | null = null;
  while (true) {
    const params = new URLSearchParams({ limit: '100' });
    if (communityId) params.set('community_id', communityId);
    if (cursor) params.set('after', cursor);
    const resp = await fetch(`https://api.circle.so/api/v2/community_members?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!resp.ok) throw new Error(`Circle v2 ${resp.status}: ${resp.statusText}`);
    const body = await resp.json();
    const records = body.records || body.data || body.members || body.community_members || [];
    if (!Array.isArray(records) || records.length === 0) break;
    allMembers = allMembers.concat(records);
    if (body.has_next_page && body.next_cursor) { cursor = body.next_cursor; }
    else if (body.meta?.next_cursor) { cursor = body.meta.next_cursor; }
    else break;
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
    
    // Validate this is a scheduled call (check for cron secret or service role)
    const cronSecret = Deno.env.get('CRON_SECRET');
    const authHeader = req.headers.get('Authorization');
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = Deno.env.get('CIRCLE_SO_API_KEY') || Deno.env.get('CIRCLE_SO_API_KEY') || '';
    const communityId = Deno.env.get('CIRCLE_SO_COMMUNITY_ID') || Deno.env.get('CIRCLE_SO_COMMUNITY_ID') || '';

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

        const memberData = {
          circle_so_id: String(cm.id),
          last_sync_date: new Date().toISOString(),
          bio: cm.bio || cm.headline || cm.about || '',
          interests: cm.tag_list || cm.tags ||
            (cm.headline ? cm.headline.split(',').map((i: string) => i.trim()).filter((i: string) => i) : []),
          profile_photo_url: cm.avatar_url || cm.profile_image_url || cm.image_url || '',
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