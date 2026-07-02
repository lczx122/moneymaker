import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Serenity — a calm stock tracker',
    template: '%s — Serenity',
  },
  description:
    'A calm, no-account stock tracker. Watch tickers, follow your portfolio and read gentle charts — no API keys, no sign-up, your data stays in your browser.',
  openGraph: {
    title: 'Serenity — a calm stock tracker',
    description: 'Watch the market without the noise. No account, no keys, data stays in your browser.',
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
              Serenity
            </Link>
            <span className="nav-tag">a calm stock tracker</span>
          </div>
        </nav>
        {children}
        <footer className="footer">
          <div className="container footer-inner">
            <span>Prices are delayed and for information only — not investment advice.</span>
            <span>
              Data via <a href="https://stooq.com" rel="noreferrer" target="_blank">stooq.com</a> · watchlist lives
              in your browser
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
