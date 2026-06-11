# Operations manual

How this business runs, who does what, and the honest math. This file is the standing brief for Claude sessions: read it, do the next most valuable thing, update it.

## The goal

Cover the owner's $100/month Claude subscription. At $5/month flat with Stripe fees (~2.9% + 30¢), each subscriber nets ≈ $4.55, so the target is **22 active subscribers**.

## The honest math & expectations

- **Costs:** $0/month. Netlify free (125k function calls/mo), Upstash free (500k commands/mo), Stripe pay-per-transaction. Margin is ~100% minus Stripe fees.
- **Capacity check:** edge caching means a render only happens on cache miss, so even hundreds of customer sites fit comfortably inside the free tiers. If we ever blow through Netlify's free tier, that's a champagne problem (it would imply far more than 22 subscribers).
- **Realistic timeline:** $0 for the first weeks. With a decent launch (see LAUNCH.md) and steady SEO, 22 subscribers in 2–6 months is plausible, not promised. Most micro-SaaS dies from zero distribution, not bad product — distribution is the actual job now.

## Division of labor

**Claude (any session, on request — "check on OGSmith"):**
- Build: new templates, new features (see roadmap), bug fixes, performance.
- Content: SEO pages, comparison pages, integration guides, changelog.
- Marketing: draft launch posts, directory submissions, reply drafts.
- Support: triage issues/emails the owner pastes in, draft replies.
- This file: keep the status section below current.

**Owner (minutes per week):**
- One-time setup: [SETUP.md](SETUP.md).
- Post launch content under their own accounts (HN/Reddit ban obvious proxy posting; it must be a human).
- Forward any support emails / Stripe disputes for Claude to draft answers.
- Approve anything outward-facing before it ships.

## Growth playbook (in priority order)

1. **Launch round** — Show HN, r/webdev, r/SideProject, Indie Hackers, dev.to post. Drafts in [LAUNCH.md](LAUNCH.md). One per week, not all at once.
2. **Free-tool directories** — the watermark is the growth loop: every free-tier image links the brand name. Submit to alternativeto.net, free-for.dev, Product Hunt, uneed.best, microlaunch.net.
3. **SEO comparison pages** — "Bannerbear alternative", "free og image API", "og images for Hugo/Jekyll/Astro/Ghost" (one page each; these are low-competition long-tail queries with buying intent).
4. **Integration guides** — step-by-step posts per static site generator, cross-posted to dev.to.
5. **Open-source angle** — keep the repo genuinely useful self-hosted; stars → traffic → conversions from people who'd rather pay $5 than run it.

## Roadmap (build when demand justifies, not before)

- [ ] More templates (event, podcast, e-commerce product card)
- [ ] `emoji=` / `image=` background param (pro)
- [ ] Custom fonts (pro) — satori accepts any TTF/WOFF
- [ ] Simple usage dashboard page (`/account?key=...`)
- [ ] Annual plan ($48/yr) once there are >5 monthly subscribers
- [ ] Custom domain when revenue justifies $10/yr

## Status

- **2026-06-11** — Product built and verified locally (5 templates, free/pro tiers, Stripe webhook + welcome provisioning, rate limiting with graceful demo mode). Awaiting owner setup per SETUP.md. Revenue: $0. Subscribers: 0.

## Incident notes / gotchas

- Demo mode (no Upstash env): no rate limiting, keys all rejected except `OGSMITH_MASTER_KEY`. Intentional fail-open so the site works before setup.
- If Upstash is unreachable at request time, the API fails open (free tier renders, keyed requests are honored) — customers' social cards must never break because our Redis hiccuped.
- Vercel Hobby is non-commercial — do not move hosting there.
