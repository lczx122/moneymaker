import type { Metadata } from 'next';
import Link from 'next/link';
import { getStripe } from '@/lib/stripe';
import { provisionKey } from '@/lib/keys';

export const metadata: Metadata = {
  title: 'Welcome to Pro',
  robots: { index: false },
};

export const dynamic = 'force-dynamic';

async function getKey(sessionId: string): Promise<{ key?: string; error?: string }> {
  const stripe = getStripe();
  if (!stripe) return { error: 'Payments are not configured on this deployment yet.' };
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== 'paid' || !session.customer) {
      return { error: 'This checkout session has not been paid.' };
    }
    return { key: await provisionKey(String(session.customer)) };
  } catch (err) {
    console.error('welcome provisioning failed', err);
    return { error: 'We could not verify your checkout session. Your payment is safe — please contact support with your Stripe receipt.' };
  }
}

export default async function Welcome({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id: sessionId } = await searchParams;
  const result = sessionId
    ? await getKey(sessionId)
    : { error: 'Missing checkout session. Follow the link from your Stripe receipt, or contact support.' };

  return (
    <main className="container">
      <div className="prose">
        <h1>{result.key ? 'Welcome to OGSmith Pro 🎉' : 'Almost there'}</h1>
        {result.key ? (
          <>
            <p>Your subscription is active. This is your API key — it also appears any time you revisit this page from your receipt link:</p>
            <div className="key-box">
              <code>{result.key}</code>
            </div>
            <p>
              Append it to your image URLs as <code className="inline">&amp;key=…</code> and the badge disappears
              immediately:
            </p>
            <pre>{`https://YOUR-OGSMITH-HOST/api/og?template=blog&title=Hello&key=${result.key.slice(0, 12)}…`}</pre>
            <p>
              Try it in the <Link href="/playground">playground</Link> (paste the key in the API key field), and see
              the <Link href="/docs">docs</Link> for per-framework snippets. To cancel, use the Stripe customer
              portal link in your email receipt — your images fall back to the free tier, they never break.
            </p>
          </>
        ) : (
          <div className="notice">{result.error}</div>
        )}
      </div>
    </main>
  );
}
