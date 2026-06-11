'use client';

import { useEffect, useMemo, useState } from 'react';

const TEMPLATES = ['gradient', 'blog', 'minimal', 'split', 'terminal'] as const;

export default function Playground() {
  const [template, setTemplate] = useState<string>('gradient');
  const [title, setTitle] = useState('Build your social card live');
  const [subtitle, setSubtitle] = useState('Tweak the fields, copy the URL, paste it in your meta tags.');
  const [site, setSite] = useState('myblog.com');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [accent, setAccent] = useState('#6366f1');
  const [apiKey, setApiKey] = useState('');
  const [copied, setCopied] = useState(false);

  const path = useMemo(() => {
    const q = new URLSearchParams();
    q.set('template', template);
    if (title) q.set('title', title);
    if (subtitle) q.set('subtitle', subtitle);
    if (site) q.set('site', site);
    if (theme !== 'dark') q.set('theme', theme);
    if (accent.toLowerCase() !== '#6366f1') q.set('accent', accent.replace('#', ''));
    if (apiKey) q.set('key', apiKey);
    return `/api/og?${q.toString()}`;
  }, [template, title, subtitle, site, theme, accent, apiKey]);

  // Debounce the image src so we don't render on every keystroke.
  const [src, setSrc] = useState(path);
  useEffect(() => {
    const t = setTimeout(() => setSrc(path), 450);
    return () => clearTimeout(t);
  }, [path]);

  const fullUrl = (typeof window !== 'undefined' ? window.location.origin : '') + path;

  return (
    <div className="playground">
      <div className="controls">
        <div className="field">
          <label htmlFor="pg-template">Template</label>
          <select id="pg-template" value={template} onChange={(e) => setTemplate(e.target.value)}>
            {TEMPLATES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pg-title">Title</label>
          <input id="pg-title" type="text" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pg-subtitle">Subtitle</label>
          <input
            id="pg-subtitle"
            type="text"
            value={subtitle}
            maxLength={220}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="pg-site">Site name</label>
          <input id="pg-site" type="text" value={site} maxLength={60} onChange={(e) => setSite(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pg-theme">Theme</label>
          <select id="pg-theme" value={theme} onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}>
            <option value="dark">dark</option>
            <option value="light">light</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pg-accent">Accent color</label>
          <input id="pg-accent" type="color" value={accent} onChange={(e) => setAccent(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pg-key">API key (optional — removes the badge)</label>
          <input
            id="pg-key"
            type="text"
            placeholder="og_live_…"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value.trim())}
          />
        </div>
      </div>

      <div className="preview-pane">
        <div className="preview-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="Live preview of your Open Graph image" width={1200} height={630} />
        </div>
        <div className="url-box">
          <pre>{fullUrl}</pre>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              navigator.clipboard.writeText(fullUrl).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? 'Copied!' : 'Copy URL'}
          </button>
        </div>
        <p style={{ color: 'var(--fg-dim)', fontSize: 14 }}>
          Replace the title with your template engine&apos;s variable (e.g.{' '}
          <code className="inline">{'{{ .Title }}'}</code> in Hugo,{' '}
          <code className="inline">{'{{ page.title }}'}</code> in Jekyll) and put the URL in your{' '}
          <code className="inline">og:image</code> meta tag. See the docs for copy-paste snippets.
        </p>
      </div>
    </div>
  );
}
