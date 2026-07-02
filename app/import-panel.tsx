'use client';

import { useRef, useState } from 'react';
import { parseImport, type ImportResult } from '@/lib/importer';
import type { Post } from '@/lib/types';

/**
 * The free-tier data path: paste or upload posts instead of using the paid
 * X API. Two-step: parse & preview, then apply.
 */
export default function ImportPanel({
  onApply,
  onClose,
}: {
  onApply: (posts: Post[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const runParse = (raw: string) => {
    try {
      setResult(parseImport(raw));
      setError(null);
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : 'Could not parse that input.');
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? '');
      setText(raw);
      runParse(raw);
    };
    reader.readAsText(file);
  };

  const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <section className="card import-panel">
      <header className="card-head">
        <div>
          <h2>Import posts</h2>
          <p className="card-sub">
            No API token needed. Paste or upload an X archive <code>tweets.js</code>, a JSON array from any
            scraper/export tool, or a CSV with <code>text</code> and <code>date</code> columns (likes/reposts/replies
            columns are picked up when present). Data stays in your browser.
          </p>
        </div>
        <button type="button" className="card-toggle" onClick={onClose}>
          Close
        </button>
      </header>

      <textarea
        className="import-text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setResult(null);
          setError(null);
        }}
        placeholder={`Paste here, e.g.\n[{"text": "$TSLA breaking out 🚀", "date": "2026-06-30T14:05:00Z", "likes": 320, "retweets": 41}, …]`}
        rows={7}
        spellCheck={false}
        aria-label="Posts to import"
      />

      <div className="import-actions">
        <input
          ref={fileRef}
          type="file"
          accept=".js,.json,.csv,.tsv,.txt"
          className="visually-hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        <button type="button" className="card-toggle" onClick={() => fileRef.current?.click()}>
          Choose file…
        </button>
        {fileName && <span className="muted import-file">{fileName}</span>}
        <button type="button" className="btn-solid" onClick={() => runParse(text)} disabled={!text.trim()}>
          Parse &amp; preview
        </button>
        {result && (
          <button type="button" className="btn-solid btn-apply" onClick={() => onApply(result.posts)}>
            Use these {result.posts.length.toLocaleString()} posts
          </button>
        )}
      </div>

      {error && <p className="import-error" role="alert">{error}</p>}
      {result && (
        <div className="import-preview" role="status">
          <p>
            Parsed <strong>{result.posts.length.toLocaleString()}</strong> posts ({result.format}) ·{' '}
            {fmtDay(result.posts[0].createdAt)} → {fmtDay(result.posts[result.posts.length - 1].createdAt)} ·{' '}
            {result.posts.filter((p) => p.tickers.length > 0).length.toLocaleString()} mention tickers
          </p>
          {result.warnings.map((w) => (
            <p key={w} className="import-warning">
              ⚠ {w}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
