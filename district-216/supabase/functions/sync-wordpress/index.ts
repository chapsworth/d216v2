// supabase/functions/sync-wordpress/index.ts
// Syncs WooCommerce Subscriptions + Customers → members table
// Primary source: WC Subscriptions (has tier/product info)
// Secondary source: WC Customers (catches any without subscriptions)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

// Map WooCommerce subscription product names → DB membership_tier values
// DB CHECK constraint: membership_tier IN ('online','tdh','marquee','business')
const TIER_FROM_PRODUCT: Record<string, string> = {
  'online members - monthly': 'online',
  'online members - annually': 'online',
  'online member': 'online',
  'tdh members - monthly': 'tdh',
  'tdh members - annually': 'tdh',
  'tdh member': 'tdh',
  'marquee members - monthly': 'marquee',
  'marquee members - annually': 'marquee',
  'marquee member': 'marquee',
  'business members - monthly': 'business',
  'business members - annually': 'business',
  'business member': 'business',
};
// Legacy tier name mapping (from meta_data)
const TIER_MAP: Record<string, string> = {
  initiate: 'online', online: 'online',
  acolyte: 'tdh', tdh: 'tdh',
  adept: 'marquee', marquee: 'marquee',
  archon: 'business', business: 'business',
};
const GUEST_ALLOWANCE: Record<string, number> = {
  business: 12, marquee: 8, tdh: 6, online: 0,
};

function tierFromProduct(productName: string): string | null {
  if (!productName) return null;
  const key = productName.toLowerCase().trim();
  return TIER_FROM_PRODUCT[key] || null;
}
function normalizeTier(raw: string): string | null {
  if (!raw) return null;
  const lower = raw.toLowerCase().trim();
  return TIER_MAP[lower] || null;
}

// Paginated WC API fetch helper
async function wcFetchAll(wpUrl: string, endpoint: string, auth: { useBasic: boolean; basic?: string; ck?: string; cs?: string }, statusFilter?: string): Promise<any[]> {
  let page = 1;
  let all: any[] = [];
  while (true) {
    const params = new URLSearchParams({ per_page: '100', page: String(page) });
    if (statusFilter) params.set('status', statusFilter);
    let url: string;
    const headers: Record<string, string> = {};
    if (auth.useBasic) {
      url = `${wpUrl}/wp-json/wc/v3/${endpoint}?${params}`;
      headers['Authorization'] = auth.basic!;
    } else {
      params.set('consumer_key', auth.ck!);
      params.set('consumer_secret', auth.cs!);
      url = `${wpUrl}/wp-json/wc/v3/${endpoint}?${params}`;
    }
    const resp = await fetch(url, { headers });
    if (!resp.ok) {
      if (page === 1) {
        const errText = await resp.text();
        throw new Error(`WordPress API error (${resp.status}): ${errText.substring(0, 300)}`);
      }
      break;
    }
    const items = await resp.json();
    if (!Array.isArray(items) || items.length === 0) break;
    all = all.concat(items);
    page++;
  }
  return all;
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

    // Bypass JWT check when called with service-role key (cron / admin tooling)
    const reqToken = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    let isServiceRole = false;
    try {
      const payload = JSON.parse(atob(reqToken.split('.')[1] || ''));
      isServiceRole = payload?.role === 'service_role';
    } catch { /* */ }

    let userProfile: any = null;
    if (!isServiceRole) {
      // Auth check
      const { data: { user: authUser }, error: authErr } = await userClient.auth.getUser();
      if (authErr || !authUser) {
        return new Response(JSON.stringify({ error: 'Not authenticated' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: prof } = await admin.from('users').select('role').eq('id', authUser.id).maybeSingle();
      userProfile = prof;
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
    }
    if (!isServiceRole && !['admin', 'manager'].includes(userProfile?.role || '')) {
      return new Response(JSON.stringify({ error: 'Unauthorized — admin or manager role required', your_role: userProfile?.role }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // WordPress credentials
    const wpUrl = Deno.env.get('WORDPRESS_API_URL') || Deno.env.get('WORDPRESS_URL') || 'https://app.district216.com';
    const consumerKey = Deno.env.get('WORDPRESS_CONSUMER_KEY') || Deno.env.get('WC_CONSUMER_KEY') || '';
    const consumerSecret = Deno.env.get('WORDPRESS_CONSUMER_SECRET') || Deno.env.get('WC_CONSUMER_SECRET') || '';
    const wpUser = Deno.env.get('WORDPRESS_USERNAME') || '';
    const wpAppPass = Deno.env.get('WORDPRESS_APP_PASSWORD') || '';
    const useBasicAuth = !!(wpUser && wpAppPass);
    const basicAuth = useBasicAuth ? `Basic ${btoa(`${wpUser}:${wpAppPass}`)}` : '';

    if (!useBasicAuth && (!consumerKey || !consumerSecret)) {
      return new Response(JSON.stringify({
        error: 'WordPress credentials not configured',
        message: 'Set WORDPRESS_CONSUMER_KEY + WORDPRESS_CONSUMER_SECRET, or WORDPRESS_USERNAME + WORDPRESS_APP_PASSWORD',
      }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const auth = { useBasic: useBasicAuth, basic: basicAuth, ck: consumerKey, cs: consumerSecret };

    // 1) Fetch ALL WooCommerce Subscriptions (active, on-hold, pending, cancelled)
    console.log('Fetching WooCommerce subscriptions...');
    const allSubscriptions = await wcFetchAll(wpUrl, 'subscriptions', auth);
    console.log(`Found ${allSubscriptions.length} subscriptions`);

    // 2) Also fetch WC Customers (catches people without subscriptions)
    console.log('Fetching WooCommerce customers...');
    const allCustomers = await wcFetchAll(wpUrl, 'customers', auth);
    console.log(`Found ${allCustomers.length} customers`);

    // Build a map: email → best member data (subscriptions take priority)
    const memberMap = new Map<string, {
      email: string; fullName: string; tier: string | null;
      wpId: string; avatar: string; joinDate: string; status: string;
    }>();

    // Process subscriptions first (primary source — has tier from product name)
    for (const sub of allSubscriptions) {
      const billing = sub.billing || {};
      const email = (billing.email || '')?.toLowerCase().trim();
      if (!email) continue;

      // Get tier from subscription product name
      const productName = sub.line_items?.[0]?.name || '';
      const tier = tierFromProduct(productName);
      const fullName = `${billing.first_name || ''} ${billing.last_name || ''}`.trim() || email;
      const isActiveSub = ['active', 'pending'].includes(sub.status);

      const existing = memberMap.get(email);
      // Keep the entry with the best status (active > on-hold > cancelled)
      if (!existing || (isActiveSub && existing.status !== 'active')) {
        memberMap.set(email, {
          email,
          fullName,
          tier,
          wpId: String(sub.customer_id || sub.id),
          avatar: '',
          joinDate: sub.date_created || new Date().toISOString(),
          status: sub.status,
        });
      }
    }

    // Add customers not already covered by subscriptions
    for (const cust of allCustomers) {
      const email = (cust.email || '')?.toLowerCase().trim();
      if (!email || memberMap.has(email)) continue;

      const rawTier =
        cust.meta_data?.find((m: any) => m.key === 'membership_tier')?.value ||
        cust.meta_data?.find((m: any) => m.key === '_membership_level')?.value || '';
      const tier = normalizeTier(rawTier);
      const fullName = `${cust.first_name || ''} ${cust.last_name || ''}`.trim() || email;

      memberMap.set(email, {
        email,
        fullName,
        tier,
        wpId: String(cust.id),
        avatar: cust.avatar_url || '',
        joinDate: cust.date_created || new Date().toISOString(),
        status: 'customer',
      });
    }

    console.log(`Unique members to sync: ${memberMap.size}`);

    let synced = 0;
    let created = 0;
    let updated = 0;
    let subsCreated = 0;
    let subsUpdated = 0;

    for (const [email, member] of memberMap) {
      try {
        const guestAllowance = member.tier ? (GUEST_ALLOWANCE[member.tier] ?? 0) : 0;

        const { data: existingMember } = await admin
          .from('members')
          .select('id, guests_remaining')
          .or(`user_email.eq.${email},created_by.eq.${email}`)
          .maybeSingle();

        if (existingMember) {
          await admin.from('members').update({
            full_name: member.fullName,
            name: member.fullName,
            ...(member.tier ? { membership_tier: member.tier } : {}),
            wordpress_id: member.wpId,
            last_sync_date: new Date().toISOString(),
            ...(member.avatar ? { profile_photo_url: member.avatar } : {}),
          }).eq('id', existingMember.id);
          updated++;
        } else {
          await admin.from('members').insert({
            user_email: email,
            created_by: email,
            full_name: member.fullName,
            name: member.fullName,
            membership_tier: member.tier || null,
            wordpress_id: member.wpId,
            guests_remaining: guestAllowance,
            annual_guest_allowance: guestAllowance,
            joined_date: member.joinDate,
            last_sync_date: new Date().toISOString(),
            ...(member.avatar ? { profile_photo_url: member.avatar } : {}),
          });
          created++;
        }

        // Also update profiles table if auth user exists
        const { data: userRow } = await admin
          .from('users')
          .select('id')
          .eq('email', email)
          .maybeSingle();
        if (userRow) {
          await admin.from('users').update({
            full_name: member.fullName,
          }).eq('id', userRow.id);
        }

        synced++;
      } catch (memberError: any) {
        console.error(`Error syncing WP member ${email}:`, memberError.message);
      }
    }

    // Sync WooCommerce subscriptions → subscriptions table
    for (const sub of allSubscriptions) {
      const billing = sub.billing || {};
      const email = (billing.email || '')?.toLowerCase().trim();
      if (!email) continue;

      const productName = sub.line_items?.[0]?.name || '';
      const tier = tierFromProduct(productName);
      if (!tier) continue;  // skip if we can't determine the tier

      // Determine billing cycle from billing_period or interval
      const period = sub.billing_period || sub.billing_interval_unit || '';
      const billingCycle = (period === 'year' || period === 'annually') ? 'yearly' : 'monthly';

      // Get amount from total or line item
      const amount = parseFloat(sub.total || sub.line_items?.[0]?.total || '0');

      const wcSubId = String(sub.id);
      const status = ['active', 'pending'].includes(sub.status) ? 'active' :
                     sub.status === 'on-hold' ? 'pending' :
                     sub.status === 'cancelled' ? 'cancelled' : 'expired';

      try {
        // Check if this WC subscription already exists
        const { data: existingSub } = await admin
          .from('subscriptions')
          .select('id')
          .eq('user_email', email)
          .eq('membership_tier', tier)
          .maybeSingle();

        if (existingSub) {
          await admin.from('subscriptions').update({
            status,
            billing_cycle: billingCycle,
            amount,
            start_date: sub.date_created || null,
            end_date: sub.end_date || sub.next_payment_date || null,
            auto_renew: sub.status === 'active',
          }).eq('id', existingSub.id);
          subsUpdated++;
        } else {
          await admin.from('subscriptions').insert({
            user_email: email,
            membership_tier: tier,
            status,
            billing_cycle: billingCycle,
            amount,
            start_date: sub.date_created || null,
            end_date: sub.end_date || sub.next_payment_date || null,
            auto_renew: sub.status === 'active',
            created_by: email,
          });
          subsCreated++;
        }
      } catch (subErr: any) {
        console.error(`Error syncing subscription for ${email}:`, subErr.message);
      }
    }

    return new Response(
      JSON.stringify({
        success: true, synced, created, updated,
        subscriptions_created: subsCreated,
        subscriptions_updated: subsUpdated,
        total_subscriptions: allSubscriptions.length,
        total_customers: allCustomers.length,
        unique_members: memberMap.size,
        message: `Synced ${synced} members (${created} new, ${updated} updated) and ${subsCreated + subsUpdated} subscriptions (${subsCreated} new, ${subsUpdated} updated) from WordPress`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err: any) {
    console.error('WordPress sync error:', err);
    return new Response(
      JSON.stringify({ error: err.message, details: 'Check edge function logs for more info' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
