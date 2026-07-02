import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Serenity Signal — trader feed analytics',
    template: '%s — Serenity Signal',
  },
  description:
    "Live analytics on @aleabitoreddit's X feed for stock traders: sentiment analysis, ticker leaderboards, posting patterns and engagement — visualized and always up to date.",
  openGraph: {
    title: 'Serenity Signal — trader feed analytics',
    description: 'Sentiment, tickers, timing and engagement from a trader’s X feed, visualized.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <div className="container nav-inner">
            <Link href="/" className="logo">
              <span className="logo-mark" aria-hidden />
              Serenity Signal
            </Link>
            <span className="nav-tag">reading @aleabitoreddit for traders</span>
          </div>
        </nav>
        {children}
        <footer className="footer">
          <div className="container footer-inner">
            <span>Sentiment scores are lexicon-based estimates — not investment advice.</span>
            <span>Auto-refreshes every 2 minutes</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
