import { engagement, type Post, type SentimentLabel } from './types';

/** Pure aggregation functions — everything the dashboard draws is computed here. */

export interface Filters {
  days: number | null; // null = all time
  ticker: string | null;
  sentiment: SentimentLabel | null;
}

export function filterPosts(posts: Post[], f: Filters, now = Date.now()): Post[] {
  const cutoff = f.days ? now - f.days * 86_400_000 : 0;
  return posts.filter(
    (p) =>
      (!cutoff || new Date(p.createdAt).getTime() >= cutoff) &&
      (!f.ticker || p.tickers.includes(f.ticker)) &&
      (!f.sentiment || p.sentiment.label === f.sentiment)
  );
}

/** Previous period of equal length, for KPI deltas. */
export function previousPeriod(posts: Post[], f: Filters, now = Date.now()): Post[] {
  if (!f.days) return [];
  const end = now - f.days * 86_400_000;
  const start = end - f.days * 86_400_000;
  return posts.filter((p) => {
    const t = new Date(p.createdAt).getTime();
    return t >= start && t < end && (!f.ticker || p.tickers.includes(f.ticker)) && (!f.sentiment || p.sentiment.label === f.sentiment);
  });
}

export const avgSentiment = (posts: Post[]) =>
  posts.length ? posts.reduce((s, p) => s + p.sentiment.score, 0) / posts.length : 0;

export const avgEngagement = (posts: Post[]) =>
  posts.length ? posts.reduce((s, p) => s + engagement(p.metrics), 0) / posts.length : 0;

export const bullishShare = (posts: Post[]) =>
  posts.length ? posts.filter((p) => p.sentiment.label === 'bullish').length / posts.length : 0;

/* ---------------- time series ---------------- */

export interface Bucket {
  key: string; // YYYY-MM-DD of bucket start
  label: string;
  count: number;
  sentiment: number; // average score
  rolling: number; // smoothed sentiment
  likes: number;
  reposts: number;
}

/** Pick a bucket size that keeps the series readable for the span. */
export function bucketSizeDays(spanDays: number): number {
  if (spanDays <= 45) return 1;
  if (spanDays <= 200) return 7;
  return 14;
}

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function timeSeries(posts: Post[], now = Date.now()): Bucket[] {
  if (posts.length === 0) return [];
  const first = new Date(posts[0].createdAt).getTime();
  const spanDays = Math.max(1, Math.ceil((now - first) / 86_400_000));
  const size = bucketSizeDays(spanDays);
  const sizeMs = size * 86_400_000;
  const start = now - Math.ceil((now - first) / sizeMs) * sizeMs;

  const n = Math.ceil((now - start) / sizeMs);
  const buckets: Bucket[] = Array.from({ length: n }, (_, i) => {
    const d = new Date(start + i * sizeMs);
    return {
      key: dayKey(d),
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: 0,
      sentiment: 0,
      rolling: 0,
      likes: 0,
      reposts: 0,
    };
  });

  for (const p of posts) {
    const i = Math.min(n - 1, Math.floor((new Date(p.createdAt).getTime() - start) / sizeMs));
    if (i < 0) continue;
    const b = buckets[i];
    b.count++;
    b.sentiment += p.sentiment.score;
    b.likes += p.metrics.likes;
    b.reposts += p.metrics.reposts;
  }
  for (const b of buckets) if (b.count) b.sentiment /= b.count;

  // Rolling mean over ±2 non-empty buckets, so quiet weeks don't zero the line.
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let weight = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) {
      if (!buckets[j].count) continue;
      const w = 3 - Math.abs(i - j);
      sum += buckets[j].sentiment * w;
      weight += w;
    }
    buckets[i].rolling = weight ? sum / weight : 0;
  }
  return buckets;
}

/* ---------------- tickers ---------------- */

export interface TickerStat {
  ticker: string;
  mentions: number;
  sentiment: number;
  bullish: number;
  bearish: number;
  neutral: number;
  engagement: number; // average per mention
  lastMention: string;
  spark: number[]; // sentiment by recent buckets
}

export function tickerStats(posts: Post[], limit = 12): TickerStat[] {
  const map = new Map<string, Post[]>();
  for (const p of posts) for (const t of p.tickers) (map.get(t) ?? map.set(t, []).get(t)!).push(p);

  const stats = [...map.entries()].map(([ticker, list]) => {
    const spark: number[] = [];
    const chunk = Math.max(1, Math.ceil(list.length / 12));
    for (let i = 0; i < list.length; i += chunk) {
      spark.push(avgSentiment(list.slice(i, i + chunk)));
    }
    return {
      ticker,
      mentions: list.length,
      sentiment: avgSentiment(list),
      bullish: list.filter((p) => p.sentiment.label === 'bullish').length,
      bearish: list.filter((p) => p.sentiment.label === 'bearish').length,
      neutral: list.filter((p) => p.sentiment.label === 'neutral').length,
      engagement: avgEngagement(list),
      lastMention: list[list.length - 1].createdAt,
      spark,
    };
  });
  return stats.sort((a, b) => b.mentions - a.mentions).slice(0, limit);
}

export function allTickers(posts: Post[]): string[] {
  const counts = new Map<string, number>();
  for (const p of posts) for (const t of p.tickers) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
}

/* ---------------- activity heatmap (market time, ET) ---------------- */

const ET_FMT = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  hour: 'numeric',
  hour12: false,
});
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function activityHeatmap(posts: Post[]): { grid: number[][]; max: number } {
  const grid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  let max = 0;
  for (const p of posts) {
    const parts = ET_FMT.formatToParts(new Date(p.createdAt));
    const wd = parts.find((x) => x.type === 'weekday')?.value ?? 'Mon';
    const hour = Number(parts.find((x) => x.type === 'hour')?.value ?? 0) % 24;
    const row = DOW.indexOf(wd);
    if (row < 0) continue;
    grid[row][hour]++;
    if (grid[row][hour] > max) max = grid[row][hour];
  }
  return { grid, max };
}

export const HEATMAP_DOW = DOW;

/* ---------------- words ---------------- */

const STOP = new Set(
  `the a an and or but of to in on for with at is are was were be been being this that it its as by from into up down out over under again then than so if not no too very can will just my your their our his her all any both each few more most other some such nor only own same s t d ll m o re ve y about after before during between above below because until while do does did doing have has had having i you he she we they them what which who whom when where why how am get got here there`.split(/\s+/)
);

export function wordFrequency(posts: Post[], limit = 18): Array<{ word: string; count: number }> {
  const counts = new Map<string, number>();
  for (const p of posts) {
    const text = p.text
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/\$[a-z0-9]+/g, ' ')
      .replace(/[^a-z\s]/g, ' ');
    for (const w of new Set(text.split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))) {
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/* ---------------- scatter & top posts ---------------- */

export interface ScatterPoint {
  id: string;
  x: number; // sentiment score
  y: number; // engagement
  label: SentimentLabel;
  text: string;
  date: string;
}

export function scatterData(posts: Post[]): ScatterPoint[] {
  return posts.map((p) => ({
    id: p.id,
    x: p.sentiment.score,
    y: engagement(p.metrics),
    label: p.sentiment.label,
    text: p.text,
    date: p.createdAt,
  }));
}

export const topPosts = (posts: Post[], limit = 6) =>
  [...posts].sort((a, b) => engagement(b.metrics) - engagement(a.metrics)).slice(0, limit);

export function sentimentShare(posts: Post[]) {
  return {
    bullish: posts.filter((p) => p.sentiment.label === 'bullish').length,
    neutral: posts.filter((p) => p.sentiment.label === 'neutral').length,
    bearish: posts.filter((p) => p.sentiment.label === 'bearish').length,
  };
}

/* ---------------- cadence ---------------- */

export function cadence(posts: Post[], now = Date.now()) {
  if (!posts.length) return { perWeek: 0, activeDays: 0, longestStreak: 0 };
  const days = new Set(posts.map((p) => p.createdAt.slice(0, 10)));
  const first = new Date(posts[0].createdAt).getTime();
  const weeks = Math.max(1, (now - first) / (7 * 86_400_000));

  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const key of [...days].sort()) {
    const t = new Date(`${key}T00:00:00Z`).getTime();
    run = prev !== null && t - prev === 86_400_000 ? run + 1 : 1;
    if (run > longest) longest = run;
    prev = t;
  }
  return { perWeek: posts.length / weeks, activeDays: days.size, longestStreak: longest };
}
