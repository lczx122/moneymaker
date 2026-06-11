import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'API documentation',
  description: 'The complete OGSmith API reference: parameters, templates, caching, and copy-paste snippets for Hugo, Jekyll, Astro and plain HTML.',
};

export default function Docs() {
  return (
    <main className="container">
      <div className="prose">
        <h1>API documentation</h1>
        <p>
          The entire API is a single <code className="inline">GET</code> endpoint that returns a 1200×630 PNG.
          Build the URL, put it in your <code className="inline">og:image</code> meta tag, done.
        </p>
        <pre>GET /api/og?template=blog&amp;title=Hello%20world&amp;site=myblog.com</pre>

        <h2>Parameters</h2>
        <table>
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Type</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code className="inline">title</code></td>
              <td>string, ≤160 chars</td>
              <td>The headline. The only parameter you really need.</td>
            </tr>
            <tr>
              <td><code className="inline">subtitle</code></td>
              <td>string, ≤220 chars</td>
              <td>Smaller supporting text under the title.</td>
            </tr>
            <tr>
              <td><code className="inline">site</code></td>
              <td>string, ≤60 chars</td>
              <td>Your site or brand name, shown small.</td>
            </tr>
            <tr>
              <td><code className="inline">template</code></td>
              <td>
                <code className="inline">gradient</code> · <code className="inline">blog</code> ·{' '}
                <code className="inline">minimal</code> · <code className="inline">split</code> ·{' '}
                <code className="inline">terminal</code>
              </td>
              <td>Layout to use. Defaults to <code className="inline">gradient</code>.</td>
            </tr>
            <tr>
              <td><code className="inline">theme</code></td>
              <td><code className="inline">dark</code> · <code className="inline">light</code></td>
              <td>Color scheme, where the template supports it. Defaults to dark.</td>
            </tr>
            <tr>
              <td><code className="inline">accent</code></td>
              <td>hex, no <code className="inline">#</code></td>
              <td>Brand color, e.g. <code className="inline">accent=f59e0b</code>.</td>
            </tr>
            <tr>
              <td><code className="inline">logo</code></td>
              <td>URL (Pro)</td>
              <td>https URL of a square logo image, shown at 64×64.</td>
            </tr>
            <tr>
              <td><code className="inline">key</code></td>
              <td>string (Pro)</td>
              <td>Your API key. Removes the badge and unlocks <code className="inline">logo</code>.</td>
            </tr>
          </tbody>
        </table>

        <h2>Copy-paste snippets</h2>
        <p>
          Replace <code className="inline">YOUR-OGSMITH-HOST</code> with this site&apos;s domain. Remember to
          URL-encode dynamic values — every template engine below does it for you.
        </p>

        <h3>Plain HTML</h3>
        <pre>{`<meta property="og:image"
  content="https://YOUR-OGSMITH-HOST/api/og?template=blog&title=My%20page%20title&site=example.com" />
<meta name="twitter:card" content="summary_large_image" />`}</pre>

        <h3>Hugo</h3>
        <pre>{`<meta property="og:image"
  content="https://YOUR-OGSMITH-HOST/api/og?template=blog&title={{ .Title | urlquery }}&site={{ .Site.Title | urlquery }}" />`}</pre>

        <h3>Jekyll (Liquid)</h3>
        <pre>{`<meta property="og:image"
  content="https://YOUR-OGSMITH-HOST/api/og?template=blog&title={{ page.title | url_encode }}&site={{ site.title | url_encode }}" />`}</pre>

        <h3>Astro</h3>
        <pre>{`---
const og = new URL('https://YOUR-OGSMITH-HOST/api/og');
og.searchParams.set('template', 'blog');
og.searchParams.set('title', frontmatter.title);
og.searchParams.set('site', 'example.com');
---
<meta property="og:image" content={og.href} />`}</pre>

        <h3>Eleventy (Nunjucks)</h3>
        <pre>{`<meta property="og:image"
  content="https://YOUR-OGSMITH-HOST/api/og?template=blog&title={{ title | urlencode }}&site=example.com" />`}</pre>

        <h2>Caching</h2>
        <p>
          Responses are served with <code className="inline">s-maxage=31536000</code> — every unique URL is
          rendered once and then served from the CDN edge. Renders only count against your quota when the cache
          misses, so in practice a 1,000-post blog uses ~1,000 renders total, not per day.
        </p>

        <h2>Free tier &amp; rate limits</h2>
        <p>
          Without a key you get all templates with a small &quot;made with OGSmith&quot; badge and up to 100
          fresh renders per day per IP. Pro keys ($5/month, flat) remove the badge, unlock{' '}
          <code className="inline">logo</code>, and raise the limit to 50,000 renders/month — see{' '}
          <Link href="/#pricing">pricing</Link>.
        </p>

        <h2>Errors</h2>
        <table>
          <thead>
            <tr>
              <th>Status</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code className="inline">401</code></td>
              <td>Unknown or revoked API key. Remove the key or fix the typo.</td>
            </tr>
            <tr>
              <td><code className="inline">429</code></td>
              <td>Free daily limit reached. Wait until tomorrow or upgrade.</td>
            </tr>
            <tr>
              <td><code className="inline">500</code></td>
              <td>Rendering failed — usually an unreachable <code className="inline">logo</code> URL.</td>
            </tr>
          </tbody>
        </table>

        <h2>Validate your cards</h2>
        <p>
          After integrating, paste a page URL into{' '}
          <a href="https://www.opengraph.xyz" rel="noopener noreferrer" target="_blank">
            opengraph.xyz
          </a>{' '}
          or your social platform&apos;s card validator to confirm crawlers see the image.
        </p>
      </div>
    </main>
  );
}
