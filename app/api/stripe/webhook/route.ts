import type Stripe from 'stripe';
import { getStripe } from '@/lib/stripe';
import { provisionKey, revokeKeyForCustomer } from '@/lib/keys';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return Response.json({ error: 'Stripe is not configured.' }, { status: 503 });
  }

  const signature = req.headers.get('stripe-signature');
  if (!signature) return Response.json({ error: 'Missing signature.' }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return Response.json({ error: 'Invalid signature.' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        if (session.customer && session.payment_status === 'paid') {
          await provisionKey(String(session.customer));
        }
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        await revokeKeyForCustomer(String(sub.customer));
        break;
      }
    }
  } catch (err) {
    console.error('webhook handling failed', err);
    return Response.json({ error: 'Webhook handling failed.' }, { status: 500 });
  }

  return Response.json({ received: true });
}
