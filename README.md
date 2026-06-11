# OGSmith ⚒️

**Open Graph images from a URL.** Drop one line in your meta-tag template and every page of your site gets an automatic, polished social card — no design tools, no build step, no SDK.

```html
<meta property="og:image"
  content="https://your-ogsmith.netlify.app/api/og?template=blog&title=My%20post%20title&site=myblog.com" />
```

Works anywhere you can print a page title into a template: **Hugo, Jekyll, Astro, Eleventy, Ghost, WordPress, Webflow, plain HTML**.

## Why

If you run Next.js you have `@vercel/og`. Everyone else either screenshots cards by hand, pays $19–49/month for a template image API, or ships ugly default previews. OGSmith is the missing low end: free with a small badge, **flat $5/month** without it.

## Features

- **5 templates** — `gradient`, `blog`, `minimal`, `split`, `terminal` — themed light/dark with your accent color
- **Edge-cached** — each unique URL renders once (~300 ms), then serves as a static file for a year
- **One GET endpoint** — the whole API fits in a meta tag
- **Free tier** — all templates, 100 fresh renders/day, small "made with OGSmith" badge
- **Pro ($5/mo flat)** — no badge, custom logo, 50k renders/month

## Stack

Next.js (App Router) · [satori](https://github.com/vercel/satori) + resvg for rendering · Upstash Redis for API keys & rate limits · Stripe Payment Links for billing. Designed to run entirely on free tiers (Netlify + Upstash).

## Self-hosting

```bash
npm install
npm run dev
# open http://localhost:3000/playground
```

It works with zero configuration ("demo mode"): images render, the badge is always on unless you set `OGSMITH_MASTER_KEY` and pass it as `?key=`. To enable paid keys and rate limiting, configure the environment variables in [`.env.example`](.env.example). Full deployment instructions: [`docs/SETUP.md`](docs/SETUP.md).

## API

See the [/docs page](app/docs/page.tsx) of a running instance, or skim:

| Param | Notes |
| --- | --- |
| `title` | the headline (required, in practice) |
| `subtitle` | supporting line |
| `site` | brand/site name |
| `template` | `gradient` (default) · `blog` · `minimal` · `split` · `terminal` |
| `theme` | `dark` (default) · `light` |
| `accent` | hex without `#`, e.g. `f59e0b` |
| `logo` | https URL of a square logo (Pro) |
| `key` | API key (Pro) |

## License

MIT for the code. Inter font included under the [SIL Open Font License](assets/fonts/LICENSE-OFL.txt).
