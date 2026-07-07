import { createClientFromRequest, fetchWithRetry } from '../_shared/base44-compat.ts';

// Circle Admin API v2 (page-based pagination, Bearer or Token auth)
// Endpoint: https://app.circle.so/api/admin/v2/community_members
// Response shape: { page, per_page, has_next_page, count, page_count, records: [...] }
async function fetchCircleV2(token: string, communityId: string): Promise<any[]> {
  let allMembers: any[] = [];
  let page = 1;
  while (true) {
    const params = new URLSearchParams({ per_page: '100', page: String(page) });
    if (communityId) params.set('community_id', communityId);
    const resp = await fetchWithRetry(`https://app.circle.so/api/admin/v2/community_members?${params}`, {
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

    // Accept: cron secret, service-role JWT (legacy), Supabase secret key, or admin user
    const cronSecret = Deno.env.get('CRON_SECRET') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const providedCronHdr = req.headers.get('x-cron-secret') || '';
    const authHeader = req.headers.get('Authorization') || '';

    let isAuthorized =
      (cronSecret && providedCronHdr === cronSecret) ||
      (cronSecret && authHeader === `Bearer ${cronSecret}`) ||
      (serviceRoleKey && authHeader === `Bearer ${serviceRoleKey}`);

    // Decode JWT and accept any service_role token (covers legacy SRK)
    if (!isAuthorized && authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.slice(7);
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
          if (payload.role === 'service_role') isAuthorized = true;
        }
      } catch (_) { /* not a JWT */ }
    }

    if (!isAuthorized) {
      try {
        const user = await base44.auth.me();
        if (user && user.role === 'admin') isAuthorized = true;
      } catch (_) { /* ignore */ }
    }

    if (!isAuthorized) {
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

        // Flatten profile fields (Headline, Bio, Location, socials, etc.)
        const fpf = cm.flattened_profile_fields || {};
        const profileField = (k: string) => {
          if (typeof fpf[k] === 'string' && fpf[k]) return fpf[k];
          const f = (cm.profile_fields || []).find((pf: any) => pf?.key === k);
          const v = f?.community_member_profile_field;
          return v?.text || v?.textarea || v?.display_value || null;
        };

        const bio = profileField('bio') || cm.bio || cm.headline || cm.about || null;
        const headline = profileField('headline') || cm.headline || null;
        const location = profileField('location') || cm.location || null;
        const website = profileField('website') || null;
        const twitter = profileField('twitter_url') || null;
        const facebook = profileField('facebook_url') || null;
        const instagram = profileField('instagram_url') || null;
        const linkedin = profileField('linkedin_url') || null;
        const profession = profileField('profession') || null;
        const company = profileField('company') || null;
        const birthday = profileField('birthday') || null;
        const expertise = profileField('expertise') || null;
        const membershipType = profileField('membership_types') || null;

        // Tags can come from member_tags (objects) or top-level tags/tag_list (strings)
        const memberTags: string[] = Array.isArray(cm.member_tags)
          ? cm.member_tags.map((t: any) => t?.name || t?.label || t).filter(Boolean)
          : [];
        const interests: string[] = [
          ...(Array.isArray(cm.tag_list) ? cm.tag_list : []),
          ...(Array.isArray(cm.tags) ? cm.tags : []),
          ...memberTags,
        ].map((t) => String(t).trim()).filter(Boolean);

        // Full structured payload kept on the member row for the UI
        const circleProfile = {
          id: cm.id,
          public_uid: cm.public_uid || null,
          profile_url: cm.profile_url || null,
          first_name: cm.first_name || null,
          last_name: cm.last_name || null,
          name: cm.name || null,
          email: cm.email || null,
          headline,
          bio,
          location,
          website,
          twitter,
          facebook,
          instagram,
          linkedin,
          profession,
          company,
          birthday,
          expertise,
          membership_type: membershipType,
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
          tags: Array.from(new Set(interests)),
          synced_at: new Date().toISOString(),
        };

        const memberData = {
          circle_so_id: String(cm.id),
          last_sync_date: new Date().toISOString(),
          bio,
          profile_photo_url: cm.avatar_url || cm.profile_image_url || cm.image_url || null,
          interests: Array.from(new Set(interests)),
          circle_profile: circleProfile,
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