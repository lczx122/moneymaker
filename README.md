# Serenity 🌿

**A calm stock tracker.** Watch the tickers you care about, note what you hold, and let the rest of the noise go. No account, no API keys, no database — your watchlist lives in your browser.

## Features

- **Watchlist** — add any ticker (`AAPL`, `VTI`, `BRK-B`, `SAP.DE`, `^SPX`); quotes refresh every minute
- **Portfolio** — optionally record shares and average cost per holding to see value, day change and all-time gain
- **Gentle charts** — sparklines on every row, expandable 1M / 3M / 1Y charts, all dependency-free SVG
- **No accounts, no keys** — market data comes from [stooq.com](https://stooq.com)'s free CSV endpoints; the watchlist persists in `localStorage`
- **Graceful offline mode** — if the market feed is unreachable, the app switches to clearly-labelled deterministic sample data instead of breaking

## Stack

Next.js (App Router, TypeScript) · plain CSS · zero client-side dependencies beyond React. Two small API routes proxy Stooq and normalize its CSV:

| Route | Purpose |
| --- | --- |
| `GET /api/quote?symbols=AAPL,MSFT` | Delayed snapshot quotes (≤30 symbols) |
| `GET /api/history?symbol=AAPL&days=400` | Daily closes for charts |

Bare tickers are treated as US listings (`aapl` → `aapl.us`); add a suffix for other exchanges (`sap.de`). Responses are cache-friendly (`s-maxage`) so a CDN absorbs most traffic.

## Run it

```bash
npm install
npm run dev
# open http://localhost:3000
```

Deploys as-is to Netlify (see `netlify.toml`) or anywhere Next.js runs. Behind a corporate proxy, `HTTPS_PROXY` is honored for the upstream market-data fetches.

## Disclaimer

Prices are delayed and provided for information only. Nothing here is investment advice.

## License

MIT.
