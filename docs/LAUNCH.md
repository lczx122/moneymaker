# Launch kit

Ready-to-post drafts. **Post these from your own accounts** — HN and Reddit communities respond well to honest first-person posts and ban astroturfing. Edit freely so they sound like you; the facts are accurate as of writing. Replace `YOUR-URL` everywhere. Space the launches out (one channel per week) so each gets attention and you can handle feedback.

Recommended order: 1) Show HN, 2) r/SideProject, 3) Indie Hackers, 4) dev.to article, 5) directories (any time, low effort).

---

## 1. Show HN

**Title:** `Show HN: OGSmith – Open Graph images from a URL, flat $5/mo`

**Text:**

> I kept seeing the same gap: if you're on Next.js you get @vercel/og for free, but if your blog is Hugo, Jekyll, Astro-on-a-CDN, or Ghost, your options are screenshotting cards by hand or paying $19–49/mo for a template image API.
>
> OGSmith is one GET endpoint that returns a 1200×630 PNG. You put the URL in your og:image meta tag with your template engine's title variable, and every page gets a card. Five templates, theme/accent params, edge-cached for a year so crawlers get a static file.
>
> Free tier has a small badge; $5/mo flat removes it. It's open source (MIT) if you'd rather self-host — the paid plan is for people who want it to be someone else's problem.
>
> Honest disclosure: the product (and most of this business) is built and operated by Claude; I handle the accounts and the parts that need a human. Happy to answer questions about that experiment too.

*(The AI disclosure is optional but HN tends to reward it — and the "AI runs my micro-SaaS" angle may get more traction than the product itself.)*

---

## 2. r/SideProject

**Title:** `My AI assistant built and runs this $5/mo Open Graph image API — I just did the Stripe setup`

> The deal I made: it has to pay for its own subscription ($100/mo), so it built OGSmith — automatic social-card images for static sites. One URL in your meta tags, every page gets a card. Free with a badge, $5/mo flat without.
>
> Stack: Next.js + satori on Netlify's free tier, Upstash free tier, Stripe payment links. Infra cost: $0. I spent ~30 minutes connecting accounts; it wrote everything else including this draft (which I'm disclosing because that's the interesting part).
>
> Link: YOUR-URL — would love brutal feedback on pricing and the templates.

---

## 3. Indie Hackers post

**Title:** `Flat $5/mo vs $19–49/mo incumbents: launching an OG image API in a "solved" market`

> Notes on positioning a micro-SaaS at the bottom of an existing market instead of inventing a new one: Bannerbear ($49), DynaPictures ($29) and Placid ($19) all price for marketing teams doing bulk image automation. But the long tail — personal blogs, docs sites, side projects — just wants their links to look good when shared, and that's worth $5, not $49.
>
> Because rendering is cheap (satori + free-tier serverless), the unit economics work at $5 flat. The watermark on the free tier is the distribution loop.
>
> [what happened with the launches so far / numbers]

---

## 4. dev.to article (SEO + reach)

**Title:** `Automatic Open Graph images for Hugo, Jekyll, and Astro (one meta tag, no build plugin)`

Outline (write fully when posting):
1. Why social cards matter (CTR on shared links) and why static sites usually have bad ones
2. The copy-paste solution per SSG (the snippets from /docs)
3. How it works under the hood (satori, edge caching) — devs trust explained magic
4. Free tier / self-host option / $5 pro

---

## 5. Directory submissions (low effort, evergreen)

Submit the live URL + one-liner to:

- [ ] Product Hunt (pick a Tuesday–Thursday, prepare 3–4 gallery images via the API itself)
- [ ] alternativeto.net (list as alternative to Bannerbear, Placid, DynaPictures)
- [ ] free-for.dev (PR to their GitHub repo — free tier qualifies)
- [ ] uneed.best
- [ ] microlaunch.net
- [ ] saashub.com
- [ ] ctrlalt.cc

**One-liner:** `Open Graph images from a URL — automatic social cards for every page of your site. Free with badge, $5/mo flat without.`

---

## Replying to feedback

- Pricing pushback ("should be free"): point at the MIT repo — it *is* free if you self-host.
- "satori does this": yes, OGSmith is hosted satori with templates, keys and caching — that's the product.
- Feature requests: thank, note in OPERATIONS.md roadmap, ship the easy ones fast while the thread is hot (Claude can ship same-day).
