import { createClientFromRequest, fetchWithRetry } from '../_shared/base44-compat.ts';

// Circle API v2 (cursor-based pagination, Bearer auth)
async function fetchCircleV2(token: string, communityId: string): Promise<any[]> {
  let allMembers: any[] = [];
  let cursor: string | null = null;
  while (true) {
    const params = new URLSearchParams({ limit: '100' });
    if (communityId) params.set('community_id', communityId);
    if (cursor) params.set('after', cursor);
    const resp = await fetchWithRetry(`https://api.circle.so/api/v2/community_members?${params}`, {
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
    const resp = await fetchWithRetry(url, { headers: { Authorization: `Token ${token}` } });
    if (!resp.ok) break;
    const data = await resp.json();
    const members = data.community_members || data;
    if (!Array.isArray(members) || members.length === 0) break;
    allMembers = allMembers.concat(members);
    page++;
  }
  return allMembers;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = Deno.env.get('CIRCLE_SO_API_KEY');
    const communityId = Deno.env.get('CIRCLE_SO_COMMUNITY_ID') || '';

    if (!apiKey) {
      return Response.json({ 
        error: 'Circle.so credentials not configured',
        message: 'Please set CIRCLE_SO_API_KEY and CIRCLE_SO_COMMUNITY_ID in settings'
      }, { status: 400 });
    }

    // Try v2 first, fall back to v1
    let circleMembers: any[] = [];
    let apiVersion = 'v2';
    console.log(`Fetching from Circle.so community: ${communityId}`);
    try {
      circleMembers = await fetchCircleV2(apiKey, communityId);
    } catch (v2Error) {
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
        const memberEmail = (cm.email || cm.user_email || '')?.toLowerCase();
        if (!memberEmail) continue;
        console.log(`Processing Circle.so member: ${memberEmail}`);
        
        const existingUsers = await base44.asServiceRole.entities.User.filter({ 
          email: memberEmail 
        });

        const fullName = cm.name || cm.display_name ||
          `${cm.first_name || ''} ${cm.last_name || ''}`.trim() || memberEmail;

        const memberData = {
          circle_so_id: String(cm.id),
          last_sync_date: new Date().toISOString(),
          bio: cm.bio || cm.headline || cm.about || null,
          profile_photo_url: cm.avatar_url || cm.profile_image_url || cm.image_url || null,
          interests: cm.tag_list || cm.tags || [],
        };

        if (existingUsers && existingUsers.length > 0) {
          const existingUser = existingUsers[0];
          await base44.asServiceRole.entities.User.update(existingUser.id, {
            circle_so_id: String(cm.id)
          });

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
          console.log(`User not found for Circle.so member: ${memberEmail}`);
        }

        synced++;
      } catch (memberError) {
        console.error(`Error syncing Circle.so member:`, memberError);
      }
    }

    // ── Sync Spaces ──
    let spacesSynced = 0;
    try {
      const spacesResp = await fetchWithRetry(
        `https://app.circle.so/api/v2/spaces${communityId ? `?community_id=${communityId}` : ''}`,
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      if (!spacesResp.ok) {
        // Try v1 fallback
        const v1Resp = await fetchWithRetry(
          `https://app.circle.so/api/v1/spaces?community_id=${communityId}`,
          { headers: { Authorization: `Token ${apiKey}` } }
        );
        if (v1Resp.ok) {
          const v1Data = await v1Resp.json();
          const spaces = v1Data.spaces || v1Data || [];
          for (const s of (Array.isArray(spaces) ? spaces : [])) {
            await syncOneSpace(base44, s);
            spacesSynced++;
          }
        }
      } else {
        const spacesData = await spacesResp.json();
        const spaces = spacesData.records || spacesData.data || spacesData.spaces || spacesData || [];
        for (const s of (Array.isArray(spaces) ? spaces : [])) {
          await syncOneSpace(base44, s);
          spacesSynced++;
        }
      }
    } catch (spaceErr) {
      console.error('Circle spaces sync (non-fatal):', spaceErr);
    }

    // ── Sync Posts (from each space) ──
    let postsSynced = 0;
    try {
      const allSpaces = await base44.asServiceRole.entities.CircleSpace.list();
      for (const space of allSpaces) {
        try {
          const postsResp = await fetchWithRetry(
            `https://app.circle.so/api/v2/posts?space_id=${space.circle_space_id}&per_page=50${communityId ? `&community_id=${communityId}` : ''}`,
            { headers: { Authorization: `Bearer ${apiKey}` } }
          );
          if (!postsResp.ok) continue;
          const postsData = await postsResp.json();
          const posts = postsData.records || postsData.data || postsData.posts || postsData || [];
          for (const p of (Array.isArray(posts) ? posts : [])) {
            const postId = String(p.id);
            const existing = await base44.asServiceRole.entities.CirclePost.filter({ circle_post_id: postId });
            const postData: any = {
              circle_post_id: postId,
              space_id: space.circle_space_id,
              space_name: space.name,
              title: p.name || p.title || '',
              body_preview: (p.body?.text || p.body || p.content || '').substring(0, 500),
              author_name: p.user?.name || p.author?.name || '',
              author_email: (p.user?.email || p.author?.email || '').toLowerCase(),
              post_type: p.post_type || p.type || 'discussion',
              likes_count: p.likes_count || p.reactions_count || 0,
              comments_count: p.comments_count || 0,
              is_pinned: p.is_pinned || false,
              published_at: p.created_at || p.published_at || null,
            };
            if (existing.length > 0) {
              await base44.asServiceRole.entities.CirclePost.update(existing[0].id, postData);
            } else {
              await base44.asServiceRole.entities.CirclePost.create(postData);
            }
            postsSynced++;
          }
        } catch (postErr) {
          console.error(`Posts sync for space ${space.name} (non-fatal):`, postErr);
        }
      }
    } catch (postsErr) {
      console.error('Circle posts sync (non-fatal):', postsErr);
    }

    return Response.json({ 
      success: true,
      api_version: apiVersion,
      synced,
      created,
      updated,
      spaces_synced: spacesSynced,
      posts_synced: postsSynced,
      message: `Synced ${synced} members, ${spacesSynced} spaces, ${postsSynced} posts from Circle.so`
    });

  } catch (error) {
    console.error('Circle.so sync error:', error);
    return Response.json({ 
      error: error.message,
      details: 'Check server logs for more information'
    }, { status: 500 });
  }
});

async function syncOneSpace(base44: any, s: any) {
  const spaceId = String(s.id);
  const existing = await base44.asServiceRole.entities.CircleSpace.filter({ circle_space_id: spaceId });
  const spaceData: any = {
    circle_space_id: spaceId,
    name: s.name || '',
    slug: s.slug || '',
    description: s.description || '',
    space_type: s.space_type || s.type || 'basic',
    is_private: s.is_private || s.visibility === 'private' || false,
    member_count: s.member_count || s.members_count || 0,
    post_count: s.post_count || s.posts_count || 0,
    image_url: s.image_url || s.emoji || null,
    last_sync: new Date().toISOString(),
  };
  if (existing.length > 0) {
    await base44.asServiceRole.entities.CircleSpace.update(existing[0].id, spaceData);
  } else {
    await base44.asServiceRole.entities.CircleSpace.create(spaceData);
  }
}