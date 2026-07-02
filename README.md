# Serenity Signal 📡

**A trader-focused analytics dashboard for [@aleabitoreddit](https://x.com/aleabitoreddit)'s X feed.** Every post is pulled, scored and visualized — sentiment, tickers, timing, engagement — and the dashboard keeps itself up to date.

## What it analyzes

| Analysis | Where it shows up |
| --- | --- |
| **Sentiment** — finance-tuned lexicon scoring (bullish/bearish terms, negation, intensifiers, phrases like "guidance cut", emoji 🚀📉), every score explainable by its matched terms | Sentiment-over-time chart, mix bar, stance badges, KPI deltas |
| **Ticker extraction** — cashtags with per-ticker stance, trend, bull/bear counts and engagement conversion | Ticker board, ticker filter, chips on every post |
| **Timing** — posting cadence, streaks, weekday × hour heatmap in US market time | "When they post" heatmap, posts/week tile |
| **Engagement** — likes/reposts over time, engagement per post, does-conviction-pay scatter | Engagement chart, scatter, top posts |
| **Vocabulary** — most frequent words with stopwords and tickers removed | Vocabulary bars |

Everything is scoped by one filter row (date range · ticker · sentiment); all charts re-render against the same slice. Each chart ships hover tooltips, keyboard focus, and a table-view twin.

## Always up to date

- The server keeps the timeline cached and pulls **incremental updates** (`since_id`) from the X API v2 every 2 minutes.
- The client polls `/api/feed` on the same cadence; during refetch the previous render is held at reduced opacity — no flashes.

## Setup

```bash
npm install
npm run dev   # http://localhost:3000
```

With no configuration the dashboard runs on a clearly-labelled **deterministic sample corpus**, so every chart is demonstrable offline. To go live:

| Env var | Purpose |
| --- | --- |
| `X_BEARER_TOKEN` | X API v2 bearer token (App-only). Required for live data — the timeline endpoint needs a paid API tier. |
| `X_USERNAME` | Account to analyze (default `aleabitoreddit`) |
| `X_DISPLAY_NAME` | Display name shown in the UI (default `Serenity`) |

Deploys as-is to Netlify (`netlify.toml`) or anywhere Next.js runs. `HTTPS_PROXY` is honored for upstream fetches.

## Design

Charts follow a validated dataviz method: palette checked for CVD separation, lightness band, chroma and contrast (light **and** dark mode are separately selected sets, not an automatic flip); diverging blue↔red carries sentiment polarity; a sequential blue ramp carries magnitude; marks are thin with surface gaps and rings; tooltips enhance but never gate — every value is reachable through direct labels or the table views.

## Stack

Next.js (App Router, TypeScript) · plain CSS · zero chart libraries (hand-rolled SVG) · one API route proxying X API v2.

## Disclaimer

Sentiment scores are lexicon-based estimates of the language in posts. Nothing here is investment advice.

## License

MIT.
