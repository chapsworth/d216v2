import { createClient } from 'npm:@supabase/supabase-js@2';
import { createClientFromRequest } from '../_shared/base44-compat.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  const startedAt = Date.now();
  const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const logSyncRun = async (args: Record<string, unknown>) => {
    try { await adminClient.rpc('log_sync_run', args); } catch (e) { console.error('log_sync_run failed:', e); }
  };
  let action: string | undefined;
  let userEmail: string | undefined;
  try {
    // Validate webhook signature if configured
    const webhookSecret = Deno.env.get('WP_WEBHOOK_SECRET') || Deno.env.get('WORDPRESS_WEBHOOK_SECRET');
    if (webhookSecret) {
      const signature = req.headers.get('X-WP-Signature') || req.headers.get('x-wp-webhook-signature');
      if (!signature) {
        return Response.json({ error: 'Missing signature' }, { status: 401 });
      }
      const bodyText = JSON.stringify(await req.clone().json());
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw', encoder.encode(webhookSecret),
        { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(bodyText));
      const computed = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('');
      if (computed !== signature) {
        return Response.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const payload = await req.json();
    const base44 = createClientFromRequest(req);

    // WordPress webhook payload structure
    const { action: act, user } = payload; // action: 'created', 'updated', 'deleted'
    action = act;
    userEmail = user?.email;

    if (!user || !user.email) {
      return Response.json({ error: 'Invalid payload' }, { status: 400 });
    }

    let result;

    if (action === 'created' || action === 'updated') {
      // Check if user exists in Base44
      const existingUsers = await base44.asServiceRole.entities.User.filter({ 
        email: user.email 
      });

      const memberData = {
        wordpress_id: user.id?.toString(),
        last_sync_date: new Date().toISOString()
      };

      // Extract membership tier from metadata
      if (user.meta_data) {
        const tierMeta = user.meta_data.find(m => m.key === 'membership_tier');
        if (tierMeta) {
          memberData.membership_tier = tierMeta.value;
          
          // Set guest allowance based on tier
          const guestAllowances = {
            'online': 0,
            'tdh': 6,
            'marquee': 8,
            'business': 12
          };
          memberData.annual_guest_allowance = guestAllowances[tierMeta.value] || 0;
          
          // Only reset guests_remaining on creation
          if (action === 'created') {
            memberData.guests_remaining = memberData.annual_guest_allowance;
          }
        }

        // Extract profile data
        const bioMeta = user.meta_data.find(m => m.key === 'bio');
        if (bioMeta) memberData.bio = bioMeta.value;

        const interestsMeta = user.meta_data.find(m => m.key === 'interests');
        if (interestsMeta) {
          memberData.interests = Array.isArray(interestsMeta.value) 
            ? interestsMeta.value 
            : interestsMeta.value.split(',').map(i => i.trim());
        }
      }

      if (existingUsers && existingUsers.length > 0) {
        // Update existing user
        const existingUser = existingUsers[0];
        await base44.asServiceRole.entities.User.update(existingUser.id, {
          wordpress_id: user.id?.toString(),
          full_name: user.display_name || user.first_name + ' ' + user.last_name
        });

        // Update or create Member record
        const existingMembers = await base44.asServiceRole.entities.Member.filter({ 
          created_by: existingUser.email 
        });
        
        if (existingMembers && existingMembers.length > 0) {
          // Don't overwrite guests_remaining on update
          const updateData = { ...memberData };
          delete updateData.guests_remaining;
          result = await base44.asServiceRole.entities.Member.update(existingMembers[0].id, updateData);
        } else {
          // CRITICAL: include created_by + email so subsequent webhooks/syncs
          // find this row via Member.filter({ created_by }) instead of
          // creating duplicates.
          result = await base44.asServiceRole.entities.Member.create({
            ...memberData,
            created_by: existingUser.email,
            email: existingUser.email,
            full_name: user.display_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email,
          });
        }
      } else {
        // User doesn't exist - note that user creation should happen through Base44 auth
        console.log(`User not found in Base44: ${user.email}`);
        result = { note: 'User not found in Base44, skipping member sync' };
      }

      // Send notification if member tier changed
      if (action === 'updated' && memberData.membership_tier) {
        await base44.asServiceRole.entities.Notification.create({
          user_email: user.email,
          title: "Membership Updated",
          message: `Your membership has been updated to ${memberData.membership_tier} tier.`,
          type: "membership"
        });
      }
    }

    await logSyncRun({
      p_source: 'wordpress',
      p_status: 'success',
      p_trigger: 'webhook',
      p_duration_ms: Date.now() - startedAt,
      p_records_updated: 1,
      p_details: { action, user_email: userEmail },
    });
    return Response.json({ 
      success: true,
      action,
      user_email: user.email,
      result
    });

  } catch (error) {
    console.error('WordPress webhook error:', error);
    await logSyncRun({
      p_source: 'wordpress',
      p_status: 'failure',
      p_trigger: 'webhook',
      p_duration_ms: Date.now() - startedAt,
      p_error: String(error?.message || error),
      p_details: { action, user_email: userEmail },
    });
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});