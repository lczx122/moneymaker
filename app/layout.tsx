import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'OGSmith — Open Graph images from a URL',
    template: '%s — OGSmith',
  },
  description:
    'Automatic Open Graph and social card images for every page of your site. One URL in your meta tags, no design work, flat $5/month.',
  openGraph: {
    title: 'OGSmith — Open Graph images from a URL',
    description: 'Automatic social card images for every page of your site. One URL, flat $5/month.',
    images: [
      '/api/og?template=gradient&title=Open%20Graph%20images%20from%20a%20URL&subtitle=Automatic%20social%20cards%20for%20every%20page%20of%20your%20site&site=OGSmith',
    ],
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <div className="container nav-inner">
            <Link href="/" className="logo">
              <span className="logo-mark" />
              OGSmith
            </Link>
            <div className="nav-links">
              <Link href="/playground">Playground</Link>
              <Link href="/docs">Docs</Link>
              <Link href="/#pricing">Pricing</Link>
              <Link href="/playground" className="btn btn-primary">
                Try it free
              </Link>
            </div>
          </div>
        </nav>
        {children}
        <footer className="footer">
          <div className="container footer-inner">
            <span>© {new Date().getFullYear()} OGSmith. Images rendered fresh, cached forever.</span>
            <span>
              <Link href="/docs">API docs</Link> · <Link href="/playground">Playground</Link>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
