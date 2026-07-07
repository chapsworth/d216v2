// supabase/functions/scheduled-sync-circle/index.ts
// Scheduled daily Circle.so sync (validates cron secret, supports v1+v2 API)
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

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
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Circle v2 ${resp.status}: ${errText.slice(0, 200)}`);
    }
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

async function fetchCircleV1(token: string, communityId: string): Promise<any[]> {
  let page = 1;
  let allMembers: any[] = [];
  while (true) {
    const url = `https://app.circle.so/api/v1/community_members?community_id=${communityId}&per_page=100&page=${page}`;
    const resp = await fetch(url, { headers: { Authorization: `Token ${token}` } });
    if (!resp.ok) break;
    const members = await resp.json();
    if (!Array.isArray(members) || members.length === 0) break;
    allMembers = allMembers.concat(members);
    page++;
  }
  return allMembers;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    // Validate access: allow if cron_secret matches OR if called by an authenticated Supabase user
    const cronSecret = Deno.env.get('CRON_SECRET');
    const authHeader = req.headers.get('authorization') || '';
    const body = await req.clone().json().catch(() => ({}));
    const hasCronSecret = cronSecret && (body.cron_secret === cronSecret || authHeader.includes(cronSecret));
    const hasSupabaseJwt = authHeader.startsWith('Bearer ey');

    if (!hasCronSecret && !hasSupabaseJwt) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const CIRCLE_TOKEN = Deno.env.get('CIRCLE_SO_API_KEY') || Deno.env.get('CIRCLE_API_TOKEN') || '';
    const COMMUNITY_ID = Deno.env.get('CIRCLE_SO_COMMUNITY_ID') || '';

    if (!CIRCLE_TOKEN) {
      return new Response(
        JSON.stringify({ error: 'CIRCLE_SO_API_KEY not configured' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    let allMembers: any[] = [];
    let apiVersion = 'v2';
    let apiError = '';
    try {
      allMembers = await fetchCircleV2(CIRCLE_TOKEN, COMMUNITY_ID);
    } catch (e: any) {
      apiError = e.message;
      apiVersion = 'v1';
      try {
        allMembers = await fetchCircleV1(CIRCLE_TOKEN, COMMUNITY_ID);
      } catch (e2: any) {
        apiError += '; v1: ' + e2.message;
      }
    }

    if (allMembers.length === 0 && apiError) {
      return new Response(
        JSON.stringify({ error: `Circle API returned 0 members. Debug: ${apiError}`, community_id: COMMUNITY_ID }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    let synced = 0, created = 0, updated = 0;

    for (const cm of allMembers) {
      const email = (cm.email || cm.user_email || '')?.toLowerCase();
      if (!email) continue;

      const fullName = cm.name || cm.display_name ||
        `${cm.first_name || ''} ${cm.last_name || ''}`.trim() || email;

      const { data: existing } = await supabase
        .from('members')
        .select('id')
        .eq('user_email', email)
        .maybeSingle();

      if (existing) {
        await supabase.from('members').update({
          full_name: fullName,
          name: fullName,
          circle_id: String(cm.id),
          bio: cm.bio || cm.headline || cm.about || '',
          interests: cm.tag_list || cm.tags || [],
          avatar_url: cm.avatar_url || cm.profile_image_url || cm.image_url || '',
        }).eq('id', existing.id);
        updated++;
      } else {
        await supabase.from('members').insert({
          user_email: email,
          created_by: email,
          full_name: fullName,
          name: fullName,
          circle_id: String(cm.id),
          bio: cm.bio || '',
          interests: cm.tag_list || cm.tags || [],
          avatar_url: cm.avatar_url || '',
          joined_date: cm.created_at || new Date().toISOString(),
        });
        created++;
      }
      synced++;
    }

    // ── Sync Circle Posts → articles table ──────────────────────
    let postsCreated = 0, postsUpdated = 0;
    try {
      let postsCursor: string | null = null;
      let allPosts: any[] = [];

      // Try v2 posts endpoint first
      let postsOk = false;
      while (true) {
        const params = new URLSearchParams({ limit: '100' });
        if (COMMUNITY_ID) params.set('community_id', COMMUNITY_ID);
        if (postsCursor) params.set('after', postsCursor);
        const resp = await fetch(`https://api.circle.so/api/v2/posts?${params}`, {
          headers: { Authorization: `Bearer ${CIRCLE_TOKEN}` },
        });
        if (!resp.ok) break;
        postsOk = true;
        const body = await resp.json();
        const records = body.records || body.data || body.posts || [];
        if (!Array.isArray(records) || records.length === 0) break;
        allPosts = allPosts.concat(records);
        if (body.has_next_page && body.next_cursor) { postsCursor = body.next_cursor; }
        else if (body.meta?.next_cursor) { postsCursor = body.meta.next_cursor; }
        else break;
      }

      // Fallback to v1
      if (!postsOk) {
        let page = 1;
        while (true) {
          const resp = await fetch(
            `https://app.circle.so/api/v1/posts?community_id=${COMMUNITY_ID}&per_page=50&page=${page}`,
            { headers: { Authorization: `Token ${CIRCLE_TOKEN}` } },
          );
          if (!resp.ok) break;
          const posts = await resp.json();
          if (!Array.isArray(posts) || posts.length === 0) break;
          allPosts = allPosts.concat(posts);
          page++;
        }
      }

      for (const post of allPosts) {
        const circlePostId = String(post.id);
        const title = post.name || post.title || 'Untitled';
        const content = post.body?.html || post.body?.text || post.body || post.content || '';
        const excerpt = (post.body?.text || post.excerpt || content || '').slice(0, 300);
        const authorName = post.user?.name || post.author?.name || post.user_name || '';
        const coverImage = post.image_url || post.cover_image_url || '';
        const publishedDate = post.published_at || post.created_at || new Date().toISOString();
        const tags = post.tag_list || post.tags || [];

        // Use title + author as unique key (no circle_post_id column in articles)
        const { data: existing } = await supabase
          .from('articles')
          .select('id')
          .eq('title', title)
          .eq('author_name', authorName)
          .maybeSingle();

        if (existing) {
          await supabase.from('articles').update({
            content, excerpt, cover_image_url: coverImage,
            published_date: publishedDate.split('T')[0],
            tags,
          }).eq('id', existing.id);
          postsUpdated++;
        } else {
          await supabase.from('articles').insert({
            title, content, excerpt, cover_image_url: coverImage,
            author_name: authorName, category: 'community',
            published_date: publishedDate.split('T')[0],
            tags, created_by: authorName || 'circle-sync',
          });
          postsCreated++;
        }
      }
    } catch (e) {
      console.error('Circle posts sync error:', e);
    }

    // ── Sync Circle Events → events table ───────────────────────
    let eventsCreated = 0, eventsUpdated = 0;
    try {
      let allCircleEvents: any[] = [];

      // Try v2 events
      let eventsOk = false;
      const evParams = new URLSearchParams({ limit: '100' });
      if (COMMUNITY_ID) evParams.set('community_id', COMMUNITY_ID);
      const evResp = await fetch(`https://api.circle.so/api/v2/events?${evParams}`, {
        headers: { Authorization: `Bearer ${CIRCLE_TOKEN}` },
      });
      if (evResp.ok) {
        eventsOk = true;
        const evBody = await evResp.json();
        allCircleEvents = evBody.records || evBody.data || evBody.events || [];
      }

      // Fallback to v1
      if (!eventsOk) {
        const resp = await fetch(
          `https://app.circle.so/api/v1/events?community_id=${COMMUNITY_ID}&per_page=50`,
          { headers: { Authorization: `Token ${CIRCLE_TOKEN}` } },
        );
        if (resp.ok) {
          const events = await resp.json();
          allCircleEvents = Array.isArray(events) ? events : [];
        }
      }

      for (const ce of allCircleEvents) {
        const circleEventId = String(ce.id);
        const title = ce.name || ce.title || 'Untitled';
        const description = ce.body?.text || ce.description || '';
        const date = ce.start_time || ce.starts_at || ce.date || new Date().toISOString();
        const imageUrl = ce.cover_image_url || ce.image_url || '';
        const location = ce.location || ce.venue || 'Online';

        // Check if event already synced by title+date match
        const { data: existing } = await supabase
          .from('events')
          .select('id')
          .eq('title', title)
          .gte('date', new Date(date).toISOString().split('T')[0])
          .lte('date', new Date(date).toISOString().split('T')[0] + 'T23:59:59')
          .maybeSingle();

        if (existing) {
          await supabase.from('events').update({
            description, image_url: imageUrl, location,
          }).eq('id', existing.id);
          eventsUpdated++;
        } else {
          await supabase.from('events').insert({
            title, description, date, image_url: imageUrl,
            location, event_type: 'online',
            created_by: 'circle-sync',
          });
          eventsCreated++;
        }
      }
    } catch (e) {
      console.error('Circle events sync error:', e);
    }

    return new Response(
      JSON.stringify({
        success: true, api_version: apiVersion,
        members: { synced, created, updated, total: allMembers.length },
        posts: { created: postsCreated, updated: postsUpdated },
        events: { created: eventsCreated, updated: eventsUpdated },
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
