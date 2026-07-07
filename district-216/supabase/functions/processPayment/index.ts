import { createClientFromRequest } from '../_shared/base44-compat.ts';

// Authorize.net payment processing
// Accepts a payment nonce from Accept.js (client-side tokenization) and charges the card
// Supports one-time payments (shop) and recurring subscriptions (membership)
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const API_LOGIN_ID = Deno.env.get('AUTHNET_API_LOGIN_ID');
    const TRANSACTION_KEY = Deno.env.get('AUTHNET_TRANSACTION_KEY');
    const IS_SANDBOX = Deno.env.get('AUTHNET_SANDBOX') === 'true';

    if (!API_LOGIN_ID || !TRANSACTION_KEY) {
      return Response.json({ error: 'Authorize.net not configured' }, { status: 500 });
    }

    const apiUrl = IS_SANDBOX
      ? 'https://apitest.authorize.net/xml/v1/request.api'
      : 'https://api.authorize.net/xml/v1/request.api';

    const { type, tier, cycle, items, opaqueData, billingAddress } = await req.json();

    if (!opaqueData?.dataDescriptor || !opaqueData?.dataValue) {
      return Response.json({ error: 'Payment token (opaqueData) is required' }, { status: 400 });
    }

    if (type === 'membership') {
      // --- Recurring subscription via ARB (Automated Recurring Billing) ---
      if (!tier) {
        return Response.json({ error: 'Tier is required for membership' }, { status: 400 });
      }

      const plans = await base44.asServiceRole.entities.SubscriptionPlan.filter({
        tier_id: tier,
        is_active: true,
      });
      const plan = plans?.[0];
      if (!plan) {
        return Response.json({ error: 'Plan not found' }, { status: 404 });
      }

      const billingCycle = cycle || 'monthly';
      const price = billingCycle === 'yearly' ? plan.yearly_price : plan.monthly_price;
      const intervalLength = billingCycle === 'yearly' ? 12 : 1;

      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 1); // Start tomorrow (Authorize.net requires future date)
      const startDateStr = startDate.toISOString().split('T')[0];

      // Create ARB subscription
      const arbRequest = {
        ARBCreateSubscriptionRequest: {
          merchantAuthentication: {
            name: API_LOGIN_ID,
            transactionKey: TRANSACTION_KEY,
          },
          subscription: {
            name: `${plan.name} - ${billingCycle}`,
            paymentSchedule: {
              interval: { length: intervalLength, unit: 'months' },
              startDate: startDateStr,
              totalOccurrences: '9999', // Ongoing until cancelled
            },
            amount: price.toFixed(2),
            payment: {
              opaqueData: {
                dataDescriptor: opaqueData.dataDescriptor,
                dataValue: opaqueData.dataValue,
              },
            },
            billTo: {
              firstName: billingAddress?.firstName || user.email.split('@')[0],
              lastName: billingAddress?.lastName || '',
              ...(billingAddress?.address ? { address: billingAddress.address } : {}),
              ...(billingAddress?.city ? { city: billingAddress.city } : {}),
              ...(billingAddress?.state ? { state: billingAddress.state } : {}),
              ...(billingAddress?.zip ? { zip: billingAddress.zip } : {}),
              ...(billingAddress?.country ? { country: billingAddress.country } : {}),
            },
          },
        },
      };

      const arbResp = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(arbRequest),
      });

      const arbResult = await arbResp.json();
      const resultCode = arbResult?.messages?.resultCode;

      if (resultCode !== 'Ok') {
        const errorMsg = arbResult?.messages?.message?.[0]?.text || 'Subscription creation failed';
        console.error('Authorize.net ARB error:', JSON.stringify(arbResult));
        return Response.json({ error: errorMsg }, { status: 400 });
      }

      const subscriptionId = arbResult.subscriptionId;

      // Also charge the first payment immediately via a regular transaction
      const chargeRequest = {
        createTransactionRequest: {
          merchantAuthentication: {
            name: API_LOGIN_ID,
            transactionKey: TRANSACTION_KEY,
          },
          transactionRequest: {
            transactionType: 'authCaptureTransaction',
            amount: price.toFixed(2),
            payment: {
              opaqueData: {
                dataDescriptor: opaqueData.dataDescriptor,
                dataValue: opaqueData.dataValue,
              },
            },
            order: {
              invoiceNumber: `SUB-${Date.now()}`,
              description: `${plan.name} Membership - ${billingCycle}`,
            },
            billTo: arbRequest.ARBCreateSubscriptionRequest.subscription.billTo,
          },
        },
      };

      const chargeResp = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chargeRequest),
      });

      const chargeResult = await chargeResp.json();
      const txnResponse = chargeResult?.transactionResponse;
      const txnResultCode = chargeResult?.messages?.resultCode;

      if (txnResultCode !== 'Ok' || !txnResponse || txnResponse.responseCode !== '1') {
        const errorMsg = txnResponse?.errors?.[0]?.errorText ||
          chargeResult?.messages?.message?.[0]?.text || 'Payment failed';
        console.error('Authorize.net charge error:', JSON.stringify(chargeResult));

        // Roll back the ARB subscription that was created moments ago so we
        // don't end up billing a customer whose first charge already failed.
        try {
          const cancelReq = {
            ARBCancelSubscriptionRequest: {
              merchantAuthentication: { name: API_LOGIN_ID, transactionKey: TRANSACTION_KEY },
              subscriptionId: String(subscriptionId),
            },
          };
          await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(cancelReq),
          });
        } catch (cancelErr) {
          console.error('Failed to roll back ARB subscription after charge failure:', cancelErr);
        }

        return Response.json({ error: errorMsg }, { status: 400 });
      }

      // Create subscription record
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + (billingCycle === 'monthly' ? 30 : 365));

      const sub = await base44.asServiceRole.entities.Subscription.create({
        user_email: user.email,
        membership_tier: tier,
        status: 'active',
        billing_cycle: billingCycle,
        amount: price,
        start_date: new Date().toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        auto_renew: true,
        authnet_subscription_id: subscriptionId,
      });

      const orderNumber = `SUB-${Date.now()}`;
      await base44.asServiceRole.entities.Order.create({
        user_email: user.email,
        order_number: orderNumber,
        items: [{ name: `${plan.name} Membership - ${billingCycle}`, quantity: 1, price }],
        total: price,
        status: 'completed',
        payment_method: 'authorize_net',
        authnet_transaction_id: txnResponse.transId,
      });

      // Update member record
      try {
        const members = await base44.asServiceRole.entities.Member.filter({ created_by: user.email });
        if (members && members.length > 0) {
          await base44.asServiceRole.entities.Member.update(members[0].id, {
            membership_tier: tier,
            joined_date: members[0].joined_date || new Date().toISOString().split('T')[0],
          });
        } else {
          await base44.asServiceRole.entities.Member.create({
            created_by: user.email,
            membership_tier: tier,
            joined_date: new Date().toISOString().split('T')[0],
          });
        }
      } catch (memberErr) {
        console.error('Failed to update member tier:', memberErr);
      }

      // Send welcome email
      try {
        await base44.functions.invoke('sendEmail', {
          type: 'welcome_member',
          data: {
            recipient_email: user.email,
            user_name: billingAddress?.firstName || user.email.split('@')[0],
            membership_tier: plan.name,
            billing_cycle: billingCycle,
            order_number: orderNumber,
            app_url: req.headers.get('origin') || '',
          },
        });
      } catch (emailErr) {
        console.error('Failed to send welcome email:', emailErr);
      }

      await base44.asServiceRole.entities.Notification.create({
        user_email: user.email,
        title: 'Welcome to District 216!',
        message: `Your ${plan.name} membership is now active.`,
        type: 'membership',
      });

      return Response.json({
        success: true,
        order_number: orderNumber,
        transaction_id: txnResponse.transId,
        subscription_id: subscriptionId,
      });

    } else {
      // --- One-time shop purchase ---
      if (!items || !Array.isArray(items) || items.length === 0) {
        return Response.json({ error: 'No items provided' }, { status: 400 });
      }

      // SECURITY: Never trust client-supplied prices. Look every product up
      // server-side from the products table and recompute the total from the
      // authoritative price.
      const ids = Array.from(new Set(items.map((i: any) => String(i.id || '')).filter(Boolean)));
      if (ids.length !== items.length) {
        return Response.json({ error: 'Each item must include an id' }, { status: 400 });
      }
      const productRows = await base44.asServiceRole.entities.Product.filter({ id: ids });
      const productMap = new Map<string, any>();
      for (const p of productRows || []) productMap.set(String(p.id), p);
      if (productMap.size !== ids.length) {
        return Response.json({ error: 'One or more products not found' }, { status: 400 });
      }

      // Build a trusted line-item list using DB prices.
      const trustedItems = items.map((item: any) => {
        const product = productMap.get(String(item.id));
        if (!product || product.is_active === false) {
          throw new Error(`Product unavailable: ${item.id}`);
        }
        const quantity = Math.max(1, parseInt(String(item.quantity || 1), 10) || 1);
        const unitPrice = Number(product.price);
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          throw new Error(`Invalid price for product ${item.id}`);
        }
        return {
          id: String(product.id),
          name: String(item.name || product.name || 'Item'),
          quantity,
          price: unitPrice,
        };
      });

      const totalAmount = trustedItems.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0);
      const orderNumber = `ORD-${Date.now()}`;

      const txnRequest = {
        createTransactionRequest: {
          merchantAuthentication: {
            name: API_LOGIN_ID,
            transactionKey: TRANSACTION_KEY,
          },
          transactionRequest: {
            transactionType: 'authCaptureTransaction',
            amount: totalAmount.toFixed(2),
            payment: {
              opaqueData: {
                dataDescriptor: opaqueData.dataDescriptor,
                dataValue: opaqueData.dataValue,
              },
            },
            order: {
              invoiceNumber: orderNumber,
              description: `District 216 Shop Order - ${items.length} item(s)`,
            },
            lineItems: {
              lineItem: trustedItems.slice(0, 30).map((item: any) => ({
                itemId: String(item.id || '').substring(0, 31),
                name: String(item.name || 'Item').substring(0, 31),
                quantity: String(item.quantity || 1),
                unitPrice: item.price.toFixed(2),
              })),
            },
            billTo: {
              firstName: billingAddress?.firstName || user.email.split('@')[0],
              lastName: billingAddress?.lastName || '',
              ...(billingAddress?.address ? { address: billingAddress.address } : {}),
              ...(billingAddress?.city ? { city: billingAddress.city } : {}),
              ...(billingAddress?.state ? { state: billingAddress.state } : {}),
              ...(billingAddress?.zip ? { zip: billingAddress.zip } : {}),
              ...(billingAddress?.country ? { country: billingAddress.country } : {}),
            },
          },
        },
      };

      const txnResp = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(txnRequest),
      });

      const txnResult = await txnResp.json();
      const txnResponse = txnResult?.transactionResponse;
      const resultCode = txnResult?.messages?.resultCode;

      if (resultCode !== 'Ok' || !txnResponse || txnResponse.responseCode !== '1') {
        const errorMsg = txnResponse?.errors?.[0]?.errorText ||
          txnResult?.messages?.message?.[0]?.text || 'Payment failed';
        console.error('Authorize.net error:', JSON.stringify(txnResult));
        return Response.json({ error: errorMsg }, { status: 400 });
      }

      // Create order record
      await base44.asServiceRole.entities.Order.create({
        user_email: user.email,
        order_number: orderNumber,
        items: trustedItems.map((item: any) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price,
        })),
        total: totalAmount,
        status: 'completed',
        payment_method: 'authorize_net',
        authnet_transaction_id: txnResponse.transId,
      });

      // Clear cart
      try {
        const cartItems = await base44.asServiceRole.entities.CartItem.filter({ user_email: user.email });
        await Promise.all(cartItems.map((item: any) => base44.asServiceRole.entities.CartItem.delete(item.id)));
      } catch (cartErr) {
        console.error('Failed to clear cart:', cartErr);
      }

      await base44.asServiceRole.entities.Notification.create({
        user_email: user.email,
        title: 'Order Confirmed!',
        message: `Your order (${orderNumber}) has been placed successfully.`,
        type: 'system',
      });

      return Response.json({
        success: true,
        order_number: orderNumber,
        transaction_id: txnResponse.transId,
      });
    }
  } catch (err: any) {
    console.error('processPayment error:', err);
    return Response.json({ error: err.message }, { status: 500 });
  }
});
