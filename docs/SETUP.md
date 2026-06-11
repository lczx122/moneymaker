# Going live — your one-time checklist (~30 minutes)

This is everything that requires a human with a legal identity. After this, the product runs itself and Claude handles the rest (see [OPERATIONS.md](OPERATIONS.md)).

You will create three free accounts: **Netlify** (hosting), **Upstash** (key storage), **Stripe** (payments). Total recurring cost: **$0**. Stripe takes ~2.9% + 30¢ per transaction, so each $5 subscription nets ≈ **$4.55**.

> Why Netlify and not Vercel? Vercel's free Hobby plan **prohibits commercial use**. Netlify's free plan allows it (125k function invocations + 100 GB bandwidth/month — far more than we need to reach $100/mo).

## 1. Deploy to Netlify (~10 min)

1. Sign up at [netlify.com](https://netlify.com) with your GitHub account.
2. **Add new site → Import an existing project → GitHub** → pick this repository, branch `main` (merge the working branch first, or point it at the working branch).
3. Netlify auto-detects Next.js. Accept the defaults and deploy.
4. In **Site configuration → Domain management**, set a nice subdomain, e.g. `ogsmith.netlify.app` (first come, first served).
5. In **Site configuration → Environment variables**, add:
   - `NEXT_PUBLIC_SITE_URL` = `https://<your-subdomain>.netlify.app`
6. Visit `https://<your-subdomain>.netlify.app/playground` — images should render (demo mode).

## 2. Upstash Redis (~5 min)

1. Sign up at [console.upstash.com](https://console.upstash.com) (free, no card).
2. **Create database** → Regional → pick the region closest to your Netlify functions (US East is a safe default). The free tier (500k commands/month) is plenty.
3. In the database's **REST API** section, copy both values into Netlify env vars:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

## 3. Stripe (~15 min)

1. Sign up at [stripe.com](https://stripe.com) and activate your account (identity + bank details — this is the part only you can do).
2. **Product catalog → Add product**: name `OGSmith Pro`, recurring, **$5.00 / month**.
3. On the product, **Create payment link**. In the payment link settings, under *After payment* choose **Don't show confirmation page → redirect customers to your website** and set the URL to:
   ```
   https://<your-subdomain>.netlify.app/welcome?session_id={CHECKOUT_SESSION_ID}
   ```
   (The `{CHECKOUT_SESSION_ID}` placeholder must be literal — Stripe fills it in.)
4. Copy the payment link URL into Netlify env var `NEXT_PUBLIC_STRIPE_PAYMENT_LINK`.
5. **Developers → API keys**: copy the secret key into `STRIPE_SECRET_KEY`.
6. **Developers → Webhooks → Add endpoint**:
   - URL: `https://<your-subdomain>.netlify.app/api/stripe/webhook`
   - Events: `checkout.session.completed` and `customer.subscription.deleted`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
7. (Recommended) **Settings → Billing → Customer portal**: enable it so customers can self-cancel from their email receipt.

## 4. Optional but nice

- `OGSMITH_MASTER_KEY` = any long random string — your personal badge-free key, useful for demos.
- In Netlify, trigger **Deploy site** once more so the new env vars take effect.

## 5. Smoke test

1. Open the pricing section — the Pro button should now link to Stripe.
2. In Stripe, toggle **Test mode**, create a test payment link the same way (test keys + test webhook), and buy with card `4242 4242 4242 4242`. You should land on `/welcome` and see an `og_live_…` key.
3. Paste the key in the playground — the badge disappears.
4. Switch everything to live mode values.

That's it. From here on, tell Claude "check on OGSmith" in any session and it will handle templates, docs, marketing drafts, and support (see [OPERATIONS.md](OPERATIONS.md) and [LAUNCH.md](LAUNCH.md)).
