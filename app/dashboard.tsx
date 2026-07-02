'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  activityHeatmap,
  allTickers,
  avgEngagement,
  avgSentiment,
  bullishShare,
  cadence,
  filterPosts,
  HEATMAP_DOW,
  previousPeriod,
  scatterData,
  sentimentShare,
  tickerStats,
  timeSeries,
  topPosts,
  wordFrequency,
  type Filters,
} from '@/lib/analysis';
import { IMPORT_STORAGE_KEY, reviveImport, serializeImport } from '@/lib/importer';
import { engagement, type FeedResponse, type Post, type SentimentLabel } from '@/lib/types';
import ImportPanel from './import-panel';
import {
  ActivityHeatmap,
  DivergingBar,
  EngagementLines,
  fmtCompact,
  fmtScore,
  SentimentScatter,
  SentimentShareBar,
  SentimentTimeline,
  Sparkline,
  TipBox,
  useTip,
  VolumeColumns,
  WordBars,
} from './charts';

const POLL_MS = 120_000;

const RANGES = [
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: '1Y', days: 365 },
  { label: 'All', days: null },
] as const;

const SENTIMENTS: Array<{ label: string; value: SentimentLabel | null }> = [
  { label: 'All sentiment', value: null },
  { label: 'Bullish', value: 'bullish' },
  { label: 'Neutral', value: 'neutral' },
  { label: 'Bearish', value: 'bearish' },
];

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/* ---------------- card with a table-view twin ---------------- */

function Card({
  title,
  subtitle,
  table,
  children,
  wide,
}: {
  title: string;
  subtitle?: string;
  table?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className={`card ${wide ? 'card-wide' : ''}`}>
      <header className="card-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="card-sub">{subtitle}</p>}
        </div>
        {table && (
          <button type="button" className="card-toggle" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
            {showTable ? 'Chart' : 'Table'}
          </button>
        )}
      </header>
      {showTable && table ? <div className="card-table">{table}</div> : children}
    </section>
  );
}

function DataTable({ head, rows }: { head: string[]; rows: Array<Array<string | number>> }) {
  return (
    <table className="data-table">
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---------------- stat tile ---------------- */

function StatTile({
  label,
  value,
  delta,
  deltaTone,
  spark,
  sparkDiverging,
  note,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: 'up' | 'down' | 'flat';
  spark?: number[];
  sparkDiverging?: boolean;
  note?: string;
}) {
  return (
    <div className="tile">
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value}</span>
      <div className="tile-foot">
        {delta && <span className={`tile-delta delta-${deltaTone ?? 'flat'}`}>{delta}</span>}
        {note && <span className="tile-note">{note}</span>}
        {spark && spark.length > 1 && <Sparkline values={spark} height={26} diverging={sparkDiverging} />}
      </div>
    </div>
  );
}

const badge = (label: SentimentLabel) =>
  label === 'bullish' ? '▲ Bullish' : label === 'bearish' ? '▼ Bearish' : '◆ Neutral';

/* ---------------- the dashboard ---------------- */

export default function Dashboard() {
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [filters, setFilters] = useState<Filters>({ days: 90, ticker: null, sentiment: null });
  const [tip, setTip] = useTip();
  const [imported, setImported] = useState<Post[] | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importNote, setImportNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/feed');
      if (!res.ok) throw new Error();
      setFeed(await res.json());
      setError(false);
    } catch {
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
    timer.current = setInterval(load, POLL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  // Revive a previous import (sentiment/tickers re-derived so lexicon updates apply).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(IMPORT_STORAGE_KEY);
      if (raw) {
        const revived = reviveImport(raw);
        if (revived?.length) setImported(revived);
      }
    } catch {
      // Storage blocked — imports just won't persist.
    }
  }, []);

  const applyImport = useCallback((newPosts: Post[]) => {
    setImported(newPosts);
    setImportOpen(false);
    try {
      localStorage.setItem(IMPORT_STORAGE_KEY, serializeImport(newPosts));
      setImportNote(null);
    } catch {
      setImportNote('Import too large to persist — it will last for this session only.');
    }
  }, []);

  const clearImport = useCallback(() => {
    setImported(null);
    try {
      localStorage.removeItem(IMPORT_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  // Imported posts replace sample data outright, and merge with live data
  // (deduped by id; live wins — its engagement counts are fresher).
  const posts = useMemo(() => {
    const base = feed?.posts ?? [];
    if (!imported?.length) return base;
    if (feed?.source !== 'live') return imported;
    const byId = new Map(imported.map((p) => [p.id, p]));
    for (const p of base) byId.set(p.id, p);
    return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [feed, imported]);

  const usingImport = Boolean(imported?.length);
  const sourceLabel =
    feed?.source === 'live'
      ? usingImport
        ? 'live + imported'
        : 'live via X API'
      : usingImport
        ? 'imported data'
        : 'sample data';
  const filtered = useMemo(() => filterPosts(posts, filters), [posts, filters]);
  const prev = useMemo(() => previousPeriod(posts, filters), [posts, filters]);

  const buckets = useMemo(() => timeSeries(filtered), [filtered]);
  const tickers = useMemo(() => tickerStats(filtered), [filtered]);
  const tickerOptions = useMemo(() => allTickers(posts), [posts]);
  const heat = useMemo(() => activityHeatmap(filtered), [filtered]);
  const scatter = useMemo(() => scatterData(filtered), [filtered]);
  const words = useMemo(() => wordFrequency(filtered), [filtered]);
  const share = useMemo(() => sentimentShare(filtered), [filtered]);
  const best = useMemo(() => topPosts(filtered), [filtered]);
  const pace = useMemo(() => cadence(filtered), [filtered]);
  const feedLatest = useMemo(() => [...filtered].reverse().slice(0, 14), [filtered]);

  const sent = avgSentiment(filtered);
  const sentPrev = prev.length ? avgSentiment(prev) : null;
  const eng = avgEngagement(filtered);
  const engPrev = prev.length ? avgEngagement(prev) : null;
  const bull = bullishShare(filtered);

  const deltaTone = (d: number): 'up' | 'down' | 'flat' => (d > 0 ? 'up' : d < 0 ? 'down' : 'flat');
  const pct = (n: number) => `${(n * 100).toFixed(0)}%`;

  if (!feed) {
    return (
      <div className="dash container">
        <p className="loading">Reading the feed…</p>
      </div>
    );
  }

  const setTicker = (t: string | null) => setFilters((f) => ({ ...f, ticker: t }));

  return (
    <div className="dash container">
      <TipBox tip={tip} />

      {feed.source === 'sample' && !usingImport && (
        <p className="banner" role="status">
          <strong>Sample data.</strong> {feed.note} Set <code>X_BEARER_TOKEN</code> to analyze the real{' '}
          <strong>@{feed.username}</strong> timeline, or{' '}
          <button type="button" className="banner-link" onClick={() => setImportOpen(true)}>
            import posts
          </button>{' '}
          — no API needed.
        </p>
      )}
      {usingImport && (
        <p className="banner" role="status">
          <strong>{feed.source === 'live' ? 'Live + imported.' : 'Imported data.'}</strong> Analyzing{' '}
          {imported!.length.toLocaleString()} imported posts
          {feed.source === 'live' ? ' merged with the live timeline' : ''}. {importNote}{' '}
          <button type="button" className="banner-link" onClick={() => setImportOpen(true)}>
            Update import
          </button>{' '}
          ·{' '}
          <button type="button" className="banner-link" onClick={clearImport}>
            Clear
          </button>
        </p>
      )}
      {error && (
        <p className="banner banner-warn" role="status">
          Refresh failed — showing the last good data.
        </p>
      )}

      {importOpen && <ImportPanel onApply={applyImport} onClose={() => setImportOpen(false)} />}

      {/* -------- filter row: scopes everything below -------- */}
      <div className="filters">
        <div className="seg" role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <button
              key={r.label}
              type="button"
              className={filters.days === r.days ? 'seg-active' : ''}
              onClick={() => setFilters((f) => ({ ...f, days: r.days }))}
            >
              {r.label}
            </button>
          ))}
        </div>
        <select
          value={filters.ticker ?? ''}
          onChange={(e) => setTicker(e.target.value || null)}
          aria-label="Filter by ticker"
        >
          <option value="">All tickers</option>
          {tickerOptions.map((t) => (
            <option key={t} value={t}>
              ${t}
            </option>
          ))}
        </select>
        <select
          value={filters.sentiment ?? ''}
          onChange={(e) => setFilters((f) => ({ ...f, sentiment: (e.target.value || null) as SentimentLabel | null }))}
          aria-label="Filter by sentiment"
        >
          {SENTIMENTS.map((s) => (
            <option key={s.label} value={s.value ?? ''}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="button" className="card-toggle" onClick={() => setImportOpen((v) => !v)}>
          Import
        </button>
        <span className="filters-meta">
          {filtered.length.toLocaleString()} posts · updated {fmtDateTime(feed.fetchedAt)} · {sourceLabel} ·
          auto-refreshes
        </span>
      </div>

      <div className={`dash-grid ${refreshing ? 'refetching' : ''}`}>
        {/* -------- KPI row -------- */}
        <div className="tiles">
          <StatTile
            label="Posts"
            value={filtered.length.toLocaleString()}
            delta={prev.length ? `${filtered.length - prev.length >= 0 ? '+' : ''}${filtered.length - prev.length} vs prior` : undefined}
            deltaTone={prev.length ? deltaTone(filtered.length - prev.length) : undefined}
            spark={buckets.map((b) => b.count)}
          />
          <StatTile
            label="Avg sentiment"
            value={fmtScore(sent)}
            delta={sentPrev !== null ? `${fmtScore(sent - sentPrev)} vs prior` : undefined}
            deltaTone={sentPrev !== null ? deltaTone(sent - sentPrev) : undefined}
            spark={buckets.filter((b) => b.count > 0).map((b) => b.rolling)}
            sparkDiverging
          />
          <StatTile label="Bullish share" value={pct(bull)} note={`${share.bullish} of ${filtered.length} posts`} />
          <StatTile
            label="Engagement / post"
            value={fmtCompact(eng)}
            delta={engPrev !== null ? `${eng - engPrev >= 0 ? '+' : ''}${fmtCompact(eng - engPrev)} vs prior` : undefined}
            deltaTone={engPrev !== null ? deltaTone(eng - engPrev) : undefined}
            spark={buckets.filter((b) => b.count > 0).map((b) => (b.likes + 2 * b.reposts) / b.count)}
          />
          <StatTile label="Posts / week" value={pace.perWeek.toFixed(1)} note={`${pace.activeDays} active days · ${pace.longestStreak}-day streak`} />
          <StatTile
            label="Top ticker"
            value={tickers[0] ? `$${tickers[0].ticker}` : '—'}
            note={tickers[0] ? `${tickers[0].mentions} mentions, ${fmtScore(tickers[0].sentiment)} avg` : 'no cashtags in slice'}
          />
        </div>

        {/* -------- sentiment over time + mix -------- */}
        <Card
          title="Sentiment over time"
          subtitle="Smoothed average score per bucket · above 0 = bullish"
          wide
          table={
            <DataTable
              head={['Bucket', 'Posts', 'Avg score', 'Smoothed']}
              rows={buckets.filter((b) => b.count > 0).map((b) => [b.label, b.count, fmtScore(b.sentiment), fmtScore(b.rolling)])}
            />
          }
        >
          <SentimentTimeline buckets={buckets} onTip={setTip} />
          <div className="mix-strip">
            <SentimentShareBar share={share} />
            <div className="mix-facts">
              <p>
                Net stance:{' '}
                <strong className={sent >= 0.12 ? 'ink-bull' : sent <= -0.12 ? 'ink-bear' : ''}>
                  {sent >= 0.12 ? 'Bullish' : sent <= -0.12 ? 'Bearish' : 'Neutral'} ({fmtScore(sent)})
                </strong>
              </p>
              <p>
                Extremes: <strong>{scatter.filter((p) => Math.abs(p.x) > 0.5).length}</strong> high-conviction posts
                in this slice.
              </p>
            </div>
          </div>
        </Card>

        {/* -------- volume + engagement -------- */}
        <Card
          title="Posting volume"
          subtitle="Posts per bucket"
          table={<DataTable head={['Bucket', 'Posts']} rows={buckets.map((b) => [b.label, b.count])} />}
        >
          <VolumeColumns buckets={buckets} onTip={setTip} />
        </Card>

        <Card
          title="Engagement"
          subtitle="Total likes and reposts per bucket"
          table={
            <DataTable
              head={['Bucket', 'Likes', 'Reposts']}
              rows={buckets.filter((b) => b.count > 0).map((b) => [b.label, b.likes.toLocaleString(), b.reposts.toLocaleString()])}
            />
          }
        >
          <EngagementLines buckets={buckets} onTip={setTip} />
        </Card>

        {/* -------- ticker board -------- */}
        <Card
          title="Ticker board"
          subtitle="Every cashtag in the slice — mentions, stance, and how talk converts to engagement"
          wide
        >
          {tickers.length === 0 ? (
            <p className="chart-empty">No cashtags in this slice.</p>
          ) : (
            <div className="board-scroll">
              <table className="board">
                <thead>
                  <tr>
                    <th>Ticker</th>
                    <th>Mentions</th>
                    <th>Avg sentiment</th>
                    <th className="num">Score</th>
                    <th>Trend</th>
                    <th className="num">Bull / Bear</th>
                    <th className="num">Eng / post</th>
                    <th className="num">Last mention</th>
                  </tr>
                </thead>
                <tbody>
                  {tickers.map((t) => (
                    <tr key={t.ticker}>
                      <td>
                        <button type="button" className="ticker-chip" onClick={() => setTicker(filters.ticker === t.ticker ? null : t.ticker)}>
                          ${t.ticker}
                        </button>
                      </td>
                      <td>
                        <div className="mbar">
                          <div className="mbar-fill" style={{ width: `${(t.mentions / tickers[0].mentions) * 100}%` }} />
                          <span>{t.mentions}</span>
                        </div>
                      </td>
                      <td>
                        <DivergingBar value={t.sentiment} />
                      </td>
                      <td className={`num ${t.sentiment > 0.12 ? 'ink-bull' : t.sentiment < -0.12 ? 'ink-bear' : ''}`}>{fmtScore(t.sentiment)}</td>
                      <td>
                        <Sparkline values={t.spark} height={26} diverging />
                      </td>
                      <td className="num">
                        {t.bullish} / {t.bearish}
                      </td>
                      <td className="num">{fmtCompact(t.engagement)}</td>
                      <td className="num muted">{fmtDate(t.lastMention)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* -------- heatmap + scatter -------- */}
        <Card
          title="When they post"
          subtitle="Posts by weekday and hour, US market time"
          table={
            <DataTable
              head={['Day', 'Hour (ET)', 'Posts']}
              rows={heat.grid
                .flatMap((row, d) => row.map((v, h) => ({ d, h, v })))
                .filter((c) => c.v > 0)
                .sort((a, b) => b.v - a.v)
                .slice(0, 30)
                .map((c) => [HEATMAP_DOW[c.d], `${c.h}:00`, c.v])}
            />
          }
        >
          <ActivityHeatmap grid={heat.grid} max={heat.max} dow={HEATMAP_DOW} onTip={setTip} />
        </Card>

        <Card
          title="Does conviction pay?"
          subtitle="Each dot is a post: stance vs engagement"
          table={
            <DataTable
              head={['Date', 'Stance', 'Score', 'Engagement', 'Post']}
              rows={[...scatter]
                .sort((a, b) => b.y - a.y)
                .slice(0, 30)
                .map((p) => [fmtDate(p.date), p.label, fmtScore(p.x), fmtCompact(p.y), p.text.slice(0, 60)])}
            />
          }
        >
          <SentimentScatter points={scatter} onTip={setTip} />
        </Card>

        {/* -------- vocabulary + top posts -------- */}
        <Card title="Vocabulary" subtitle="Most frequent words (tickers excluded)">
          <WordBars words={words} />
        </Card>

        <Card title="Top posts" subtitle="Highest engagement in the slice">
          <ul className="post-list">
            {best.map((p) => (
              <PostItem key={p.id} post={p} onTicker={setTicker} />
            ))}
          </ul>
        </Card>

        {/* -------- signal feed -------- */}
        <Card title="Signal feed" subtitle="Latest posts, scored — the terms that drove each score are shown" wide>
          <ul className="post-list feed-list">
            {feedLatest.map((p) => (
              <PostItem key={p.id} post={p} onTicker={setTicker} showTerms />
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function PostItem({ post, onTicker, showTerms }: { post: Post; onTicker: (t: string) => void; showTerms?: boolean }) {
  return (
    <li className="post">
      <div className="post-head">
        <span className={`stance stance-${post.sentiment.label}`}>
          {badge(post.sentiment.label)} {fmtScore(post.sentiment.score)}
        </span>
        <span className="post-date">{fmtDateTime(post.createdAt)}</span>
      </div>
      <p className="post-text">{post.text}</p>
      <div className="post-foot">
        <span className="post-metrics">
          {fmtCompact(post.metrics.likes)} likes · {fmtCompact(post.metrics.reposts)} reposts ·{' '}
          {fmtCompact(post.metrics.replies)} replies · {fmtCompact(engagement(post.metrics))} eng
        </span>
        <span className="post-tags">
          {post.tickers.map((t) => (
            <button key={t} type="button" className="ticker-chip" onClick={() => onTicker(t)}>
              ${t}
            </button>
          ))}
        </span>
      </div>
      {showTerms && post.sentiment.terms.length > 0 && (
        <p className="post-terms">signals: {post.sentiment.terms.join(', ')}</p>
      )}
    </li>
  );
}
