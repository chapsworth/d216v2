import { createClientFromRequest } from '../_shared/base44-compat.ts';

// Authorize.net webhook handler
// Handles payment notifications: subscription events, payment failures
// Validates SHA-512 HMAC signature from Authorize.net
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-anet-signature',
      },
    });
  }

  try {
    const AUTHNET_SIGNATURE_KEY = Deno.env.get('AUTHNET_SIGNATURE_KEY');
    const body = await req.text();

    // Verify webhook signature
    if (AUTHNET_SIGNATURE_KEY) {
      const signature = req.headers.get('x-anet-signature') || '';
      const verified = await verifyAuthNetSignature(body, signature, AUTHNET_SIGNATURE_KEY);
      if (!verified) {
        console.error('Invalid Authorize.net webhook signature');
        return Response.json({ error: 'Invalid signature' }, { status: 401 });
      }
    }

    const event = JSON.parse(body);
    const eventType = event.eventType;
    console.log(`Authorize.net webhook: ${eventType}`);

    const base44 = createClientFromRequest(req);

    switch (eventType) {
      // Subscription cancelled
      case 'net.authorize.customer.subscription.cancelled':
      case 'net.authorize.customer.subscription.suspended': {
        const subscriptionId = event.payload?.id;
        if (!subscriptionId) break;

        const subs = await base44.asServiceRole.entities.Subscription.filter({
          authnet_subscription_id: String(subscriptionId),
        });

        if (subs && subs.length > 0) {
          const newStatus = eventType.includes('cancelled') ? 'cancelled' : 'expired';
          await base44.asServiceRole.entities.Subscription.update(subs[0].id, {
            status: newStatus,
          });

          if (subs[0].user_email) {
            await base44.asServiceRole.entities.Notification.create({
              user_email: subs[0].user_email,
              title: newStatus === 'cancelled' ? 'Subscription Cancelled' : 'Subscription Suspended',
              message: newStatus === 'cancelled'
                ? 'Your membership subscription has been cancelled.'
                : 'Your membership subscription has been suspended. Please update your payment method.',
              type: 'system',
            });
          }
        }
        break;
      }

      // Payment failed on a subscription
      case 'net.authorize.payment.fraud.declined':
      case 'net.authorize.payment.authcapture.declined': {
        // Try to find the associated subscription/member and notify them
        const transactionId = event.payload?.id;
        console.log(`Payment declined, transaction: ${transactionId}`);

        // Authorize.net declined events don't always have customer email directly
        // We create a general notification if we can identify the user
        if (event.payload?.customerEmail) {
          await base44.asServiceRole.entities.Notification.create({
            user_email: event.payload.customerEmail,
            title: 'Payment Failed',
            message: 'Your payment was declined. Please update your payment method to keep your membership active.',
            type: 'system',
          });
        }
        break;
      }

      // Successful recurring payment
      case 'net.authorize.payment.authcapture.created': {
        const payload = event.payload || {};
        console.log('Payment captured:', payload.id);
        // Recurring payments are auto-processed by ARB — no action needed
        // The subscription stays active. We just log it.
        break;
      }

      default:
        console.log(`Unhandled Authorize.net event: ${eventType}`);
    }

    return Response.json({ received: true });
  } catch (err: any) {
    console.error('Authorize.net webhook error:', err);
    return Response.json({ error: err.message }, { status: 500 });
  }
});

// SHA-512 HMAC signature verification for Authorize.net webhooks
async function verifyAuthNetSignature(
  payload: string,
  sigHeader: string,
  signatureKey: string,
): Promise<boolean> {
  try {
    // Authorize.net sends: sha512=<hash>
    const expectedSig = sigHeader.replace('sha512=', '').toUpperCase();
    if (!expectedSig) return false;

    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(signatureKey),
      { name: 'HMAC', hash: 'SHA-512' },
      false,
      ['sign'],
    );

    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
    const computedSig = Array.from(new Uint8Array(sig))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();

    return computedSig === expectedSig;
  } catch {
    return false;
  }
}
