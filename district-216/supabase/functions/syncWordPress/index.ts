import { createClientFromRequest, fetchWithRetry } from '../_shared/base44-compat.ts';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const wpUrl = Deno.env.get('WORDPRESS_API_URL') || Deno.env.get('WORDPRESS_URL') || 'https://app.district216.com';
    const consumerKey = Deno.env.get('WORDPRESS_CONSUMER_KEY') || Deno.env.get('WC_CONSUMER_KEY') || '';
    const consumerSecret = Deno.env.get('WORDPRESS_CONSUMER_SECRET') || Deno.env.get('WC_CONSUMER_SECRET') || '';

    if (!consumerKey || !consumerSecret) {
      return Response.json({
        error: 'WordPress credentials not configured',
        message: 'Please set WORDPRESS_API_URL, WORDPRESS_CONSUMER_KEY, and WORDPRESS_CONSUMER_SECRET'
      }, { status: 400 });
    }

    // Paginate through ALL WooCommerce customers
    let allCustomers: any[] = [];
    let page = 1;
    const perPage = 100;
    const maxPages = 50; // safety valve

    while (page <= maxPages) {
      const url = new URL(`${wpUrl}/wp-json/wc/v3/customers`);
      url.searchParams.append('consumer_key', consumerKey);
      url.searchParams.append('consumer_secret', consumerSecret);
      url.searchParams.append('per_page', String(perPage));
      url.searchParams.append('page', String(page));

      console.log(`Fetching WooCommerce customers page ${page}…`);
      const response = await fetchWithRetry(url.toString());

      if (!response.ok) {
        const errorText = await response.text();
        console.error('WordPress API Error Response:', errorText);
        throw new Error(`WordPress API error (${response.status}): ${response.statusText} - ${errorText}`);
      }

      const customers = await response.json();
      if (!Array.isArray(customers) || customers.length === 0) break;

      allCustomers = allCustomers.concat(customers);
      console.log(`  → got ${customers.length} customers (total so far: ${allCustomers.length})`);

      // WooCommerce returns fewer than per_page when on the last page
      if (customers.length < perPage) break;
      page++;
    }

    console.log(`Found ${allCustomers.length} total customers in WooCommerce`);
    let synced = 0;
    let created = 0;
    let updated = 0;

    for (const wpMember of allCustomers) {
      try {
        console.log(`Processing WooCommerce customer: ${wpMember.email}`);
        
        // Check if user exists by wordpress_id or email
        const existingUsers = await base44.asServiceRole.entities.User.filter({ 
          email: wpMember.email 
        });

        const memberData = {
          wordpress_id: wpMember.id.toString(),
          last_sync_date: new Date().toISOString(),
          profile_photo_url: wpMember.avatar_url || null
        };

        // Determine membership tier from WooCommerce metadata
        if (wpMember.meta_data) {
          const tierMeta = wpMember.meta_data.find(m => m.key === 'membership_tier');
          if (tierMeta) {
            memberData.membership_tier = tierMeta.value;
          }
          
          // Get annual guest allowance based on tier
          const guestMeta = wpMember.meta_data.find(m => m.key === 'annual_guest_allowance');
          if (guestMeta) {
            memberData.annual_guest_allowance = parseInt(guestMeta.value);
          } else {
            // Default allowances by tier if not in metadata
            const tierAllowances = {
              'business': 12,
              'marquee': 8,
              'tdh': 6,
              'online': 0
            };
            memberData.annual_guest_allowance = tierAllowances[memberData.membership_tier] || 0;
          }
          
          // Get current guests remaining or reset to full allowance
          const guestsRemainingMeta = wpMember.meta_data.find(m => m.key === 'guests_remaining');
          if (guestsRemainingMeta) {
            memberData.guests_remaining = parseInt(guestsRemainingMeta.value);
          } else {
            memberData.guests_remaining = memberData.annual_guest_allowance;
          }

          // Get membership signup/renewal date for annual reset
          const joinedMeta = wpMember.meta_data.find(m => m.key === 'membership_start_date');
          if (joinedMeta) {
            memberData.joined_date = joinedMeta.value;
          }
        }

        if (existingUsers && existingUsers.length > 0) {
          // Update existing user's wordpress_id
          const existingUser = existingUsers[0];
          await base44.asServiceRole.entities.User.update(existingUser.id, {
            wordpress_id: wpMember.id.toString()
          });

          // Update or create Member record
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
              full_name: existingUser.full_name || wpMember.first_name
                ? `${wpMember.first_name || ''} ${wpMember.last_name || ''}`.trim()
                : wpMember.email,
            });
            created++;
          }
        } else {
          // Create new user (Note: In production, you'd use WordPress webhook for user creation)
          // For now, we'll just create member records for existing users
          console.log(`User not found for WordPress member: ${wpMember.email}`);
        }

        synced++;
      } catch (memberError) {
        console.error(`Error syncing member ${wpMember.email}:`, memberError);
      }
    }

    // ── Sync WooCommerce Orders ──
    let ordersSynced = 0;
    try {
      let orderPage = 1;
      while (orderPage <= 20) {
        const oUrl = new URL(`${wpUrl}/wp-json/wc/v3/orders`);
        oUrl.searchParams.append('consumer_key', consumerKey);
        oUrl.searchParams.append('consumer_secret', consumerSecret);
        oUrl.searchParams.append('per_page', '100');
        oUrl.searchParams.append('page', String(orderPage));
        oUrl.searchParams.append('orderby', 'date');
        oUrl.searchParams.append('order', 'desc');
        const oRes = await fetchWithRetry(oUrl.toString());
        if (!oRes.ok) break;
        const orders = await oRes.json();
        if (!Array.isArray(orders) || orders.length === 0) break;
        for (const o of orders) {
          const existing = await base44.asServiceRole.entities.WpOrder.filter({ wc_order_id: String(o.id) });
          const oData: any = {
            wc_order_id: String(o.id),
            user_email: o.billing?.email || '',
            status: o.status || 'completed',
            total: parseFloat(o.total || '0'),
            currency: o.currency || 'USD',
            payment_method: o.payment_method_title || o.payment_method || '',
            billing_name: [o.billing?.first_name, o.billing?.last_name].filter(Boolean).join(' '),
            order_date: o.date_created || null,
            line_items: (o.line_items || []).map((li: any) => ({
              name: li.name, quantity: li.quantity, total: li.total, product_id: li.product_id,
            })),
          };
          if (existing.length > 0) {
            await base44.asServiceRole.entities.WpOrder.update(existing[0].id, oData);
          } else {
            await base44.asServiceRole.entities.WpOrder.create(oData);
          }
          ordersSynced++;
        }
        if (orders.length < 100) break;
        orderPage++;
      }
    } catch (orderErr) {
      console.error('WooCommerce orders sync (non-fatal):', orderErr);
    }

    // ── Sync WooCommerce Products ──
    let productsSynced = 0;
    try {
      let prodPage = 1;
      while (prodPage <= 10) {
        const pUrl = new URL(`${wpUrl}/wp-json/wc/v3/products`);
        pUrl.searchParams.append('consumer_key', consumerKey);
        pUrl.searchParams.append('consumer_secret', consumerSecret);
        pUrl.searchParams.append('per_page', '100');
        pUrl.searchParams.append('page', String(prodPage));
        const pRes = await fetchWithRetry(pUrl.toString());
        if (!pRes.ok) break;
        const products = await pRes.json();
        if (!Array.isArray(products) || products.length === 0) break;
        for (const p of products) {
          const existing = await base44.asServiceRole.entities.WpProduct.filter({ wc_product_id: String(p.id) });
          const pData: any = {
            wc_product_id: String(p.id),
            name: p.name || '',
            slug: p.slug || '',
            status: p.status || 'publish',
            product_type: p.type || 'simple',
            price: parseFloat(p.price || '0'),
            regular_price: parseFloat(p.regular_price || '0'),
            sale_price: p.sale_price ? parseFloat(p.sale_price) : null,
            description: p.description || '',
            short_description: p.short_description || '',
            image_url: p.images?.[0]?.src || null,
            stock_quantity: p.stock_quantity || null,
            stock_status: p.stock_status || 'instock',
            categories: (p.categories || []).map((c: any) => ({ id: c.id, name: c.name })),
          };
          if (existing.length > 0) {
            await base44.asServiceRole.entities.WpProduct.update(existing[0].id, pData);
          } else {
            await base44.asServiceRole.entities.WpProduct.create(pData);
          }
          productsSynced++;
        }
        if (products.length < 100) break;
        prodPage++;
      }
    } catch (prodErr) {
      console.error('WooCommerce products sync (non-fatal):', prodErr);
    }

    // ── Sync WooCommerce Coupons ──
    let couponsSynced = 0;
    try {
      const cUrl = new URL(`${wpUrl}/wp-json/wc/v3/coupons`);
      cUrl.searchParams.append('consumer_key', consumerKey);
      cUrl.searchParams.append('consumer_secret', consumerSecret);
      cUrl.searchParams.append('per_page', '100');
      const cRes = await fetchWithRetry(cUrl.toString());
      if (cRes.ok) {
        const coupons = await cRes.json();
        for (const c of (Array.isArray(coupons) ? coupons : [])) {
          const existing = await base44.asServiceRole.entities.WpCoupon.filter({ wc_coupon_id: String(c.id) });
          const cData: any = {
            wc_coupon_id: String(c.id),
            code: c.code || '',
            discount_type: c.discount_type || 'percent',
            amount: parseFloat(c.amount || '0'),
            usage_count: c.usage_count || 0,
            usage_limit: c.usage_limit || null,
            expiry_date: c.date_expires || null,
            product_ids: c.product_ids || [],
            description: c.description || '',
            status: (c.date_expires && new Date(c.date_expires) < new Date()) ? 'expired' : 'active',
          };
          if (existing.length > 0) {
            await base44.asServiceRole.entities.WpCoupon.update(existing[0].id, cData);
          } else {
            await base44.asServiceRole.entities.WpCoupon.create(cData);
          }
          couponsSynced++;
        }
      }
    } catch (couponErr) {
      console.error('WooCommerce coupons sync (non-fatal):', couponErr);
    }

    return Response.json({ 
      success: true,
      synced,
      created,
      updated,
      orders_synced: ordersSynced,
      products_synced: productsSynced,
      coupons_synced: couponsSynced,
      message: `Synced ${synced} members, ${ordersSynced} orders, ${productsSynced} products, ${couponsSynced} coupons`
    });

  } catch (error) {
    console.error('WordPress sync error:', error);
    return Response.json({ 
      error: error.message,
      details: 'Check server logs for more information'
    }, { status: 500 });
  }
});