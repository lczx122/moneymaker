import { analyzeSentiment, extractTickers } from './sentiment';
import type { Post } from './types';

/**
 * Free-tier data path: parse posts pasted or uploaded by the user instead of
 * the paid X API. Accepts, auto-detected:
 *   1. An X data-archive `tweets.js` (window.YTD… = [{ tweet: {…} }])
 *   2. Any JSON array of post objects (flexible field names — the output of
 *      most scraper/export tools)
 *   3. CSV/TSV with a header row (text + date columns required)
 */

export interface ImportResult {
  posts: Post[];
  format: 'x-archive' | 'json' | 'csv';
  skipped: number;
  warnings: string[];
}

export const MAX_IMPORT_POSTS = 20_000;

/* ---------------- field mapping ---------------- */

const TEXT_KEYS = ['full_text', 'text', 'content', 'body', 'tweet_text', 'post'];
const DATE_KEYS = ['created_at', 'createdat', 'date', 'timestamp', 'time', 'datetime', 'created'];
const LIKE_KEYS = ['favorite_count', 'like_count', 'likes', 'favorites', 'favs', 'likecount'];
const REPOST_KEYS = ['retweet_count', 'repost_count', 'retweets', 'reposts', 'rts', 'retweetcount'];
const REPLY_KEYS = ['reply_count', 'replies', 'replycount', 'comments'];
const QUOTE_KEYS = ['quote_count', 'quotes', 'quotecount'];
const ID_KEYS = ['id_str', 'id', 'tweet_id', 'post_id'];

function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of Object.keys(obj)) {
    if (keys.includes(k.toLowerCase())) return obj[k];
  }
  return undefined;
}

function toCount(v: unknown): number {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

/** Accepts ISO strings, X archive dates ("Wed Oct 10 20:19:24 +0000 2018"), and epoch s/ms. */
function toIso(v: unknown): string | null {
  if (typeof v === 'number' || (typeof v === 'string' && /^\d{10,13}$/.test(v.trim()))) {
    const n = Number(v);
    const ms = n < 1e12 ? n * 1000 : n;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof v !== 'string') return null;
  const d = new Date(v.trim());
  if (Number.isNaN(d.getTime())) return null;
  // Guard against garbage that Date() "parses" into year 2001 etc. from a bare number
  const y = d.getUTCFullYear();
  return y >= 2006 && y <= 2100 ? d.toISOString() : null;
}

let fallbackId = 0;

function mapRecord(rec: Record<string, unknown>): Post | null {
  // X archive nests everything under `.tweet`
  const t = (typeof rec.tweet === 'object' && rec.tweet !== null ? rec.tweet : rec) as Record<string, unknown>;
  const textRaw = pick(t, TEXT_KEYS);
  if (typeof textRaw !== 'string' || !textRaw.trim()) return null;
  const createdAt = toIso(pick(t, DATE_KEYS));
  if (!createdAt) return null;

  const text = textRaw.trim();
  const idRaw = pick(t, ID_KEYS);
  const id = typeof idRaw === 'string' || typeof idRaw === 'number' ? String(idRaw) : `import-${fallbackId++}`;
  return {
    id,
    text,
    createdAt,
    metrics: {
      likes: toCount(pick(t, LIKE_KEYS)),
      reposts: toCount(pick(t, REPOST_KEYS)),
      replies: toCount(pick(t, REPLY_KEYS)),
      quotes: toCount(pick(t, QUOTE_KEYS)),
    },
    tickers: extractTickers(text),
    sentiment: analyzeSentiment(text),
  };
}

/* ---------------- CSV ---------------- */

/** Minimal RFC-4180 parser: quoted fields may contain the delimiter and newlines. */
export function parseCsv(raw: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inQuotes) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && raw[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function fromCsv(raw: string): Record<string, unknown>[] {
  // Tab-separated if the first line has tabs but the delimiter comma count is low
  const firstLine = raw.slice(0, raw.indexOf('\n') === -1 ? raw.length : raw.indexOf('\n'));
  const delim = firstLine.includes('\t') ? '\t' : firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',';
  const rows = parseCsv(raw, delim);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one data row.');
  const header = rows[0].map((h) => h.trim().toLowerCase());
  if (!header.some((h) => TEXT_KEYS.includes(h))) {
    throw new Error(`No text column found. Headers seen: ${header.join(', ')} — expected one of: ${TEXT_KEYS.join(', ')}.`);
  }
  if (!header.some((h) => DATE_KEYS.includes(h))) {
    throw new Error(`No date column found. Headers seen: ${header.join(', ')} — expected one of: ${DATE_KEYS.join(', ')}.`);
  }
  return rows.slice(1).map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ''])));
}

/* ---------------- entry point ---------------- */

export function parseImport(raw: string): ImportResult {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Nothing to import — paste posts or choose a file.');

  let format: ImportResult['format'] = 'json';
  let records: Record<string, unknown>[];

  const ytd = trimmed.match(/^window\.YTD\.[\w.]+(?:\s*\[\s*\d+\s*\])?\s*=\s*/);
  const jsonText = ytd ? trimmed.slice(ytd[0].length) : trimmed;

  if (jsonText.startsWith('[') || jsonText.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText.replace(/;\s*$/, ''));
    } catch {
      throw new Error('That looks like JSON but did not parse. Check for truncation.');
    }
    // API-response wrappers: {data: [...]}, {posts: [...]}, {tweets: [...]}
    if (parsed && !Array.isArray(parsed) && typeof parsed === 'object') {
      const o = parsed as Record<string, unknown>;
      parsed = o.data ?? o.posts ?? o.tweets ?? o.results ?? parsed;
    }
    if (!Array.isArray(parsed)) throw new Error('Expected a JSON array of posts.');
    records = parsed.filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null);
    format = ytd || records.some((r) => 'tweet' in r) ? 'x-archive' : 'json';
  } else {
    records = fromCsv(trimmed);
    format = 'csv';
  }

  fallbackId = 0;
  const seen = new Set<string>();
  const posts: Post[] = [];
  let skipped = 0;
  for (const rec of records) {
    const post = mapRecord(rec);
    if (!post) {
      skipped++;
      continue;
    }
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    posts.push(post);
  }
  if (posts.length === 0) {
    throw new Error('No usable posts found — every row was missing text or a parseable date.');
  }

  posts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const warnings: string[] = [];
  if (skipped > 0) warnings.push(`${skipped} row${skipped === 1 ? '' : 's'} skipped (missing text or date).`);
  if (posts.length > MAX_IMPORT_POSTS) {
    warnings.push(`Capped at the most recent ${MAX_IMPORT_POSTS.toLocaleString()} posts.`);
    posts.splice(0, posts.length - MAX_IMPORT_POSTS);
  }
  const noMetrics = posts.filter((p) => p.metrics.likes + p.metrics.reposts + p.metrics.replies === 0).length;
  if (noMetrics === posts.length) {
    warnings.push('No engagement columns found — engagement charts will read zero.');
  }
  return { posts, format, skipped, warnings };
}

/* ---------------- browser persistence ---------------- */

export const IMPORT_STORAGE_KEY = 'serenity.imported.v1';

interface StoredImport {
  savedAt: string;
  posts: Array<Pick<Post, 'id' | 'text' | 'createdAt' | 'metrics'>>;
}

/** Store the minimal fields; sentiment/tickers are re-derived on load so lexicon updates apply. */
export function serializeImport(posts: Post[]): string {
  const stored: StoredImport = {
    savedAt: new Date().toISOString(),
    posts: posts.map(({ id, text, createdAt, metrics }) => ({ id, text, createdAt, metrics })),
  };
  return JSON.stringify(stored);
}

export function reviveImport(raw: string): Post[] | null {
  try {
    const stored = JSON.parse(raw) as StoredImport;
    if (!Array.isArray(stored.posts)) return null;
    return stored.posts
      .filter((p) => typeof p.text === 'string' && typeof p.createdAt === 'string')
      .map((p) => ({
        ...p,
        metrics: {
          likes: toCount(p.metrics?.likes),
          reposts: toCount(p.metrics?.reposts),
          replies: toCount(p.metrics?.replies),
          quotes: toCount(p.metrics?.quotes),
        },
        tickers: extractTickers(p.text),
        sentiment: analyzeSentiment(p.text),
      }));
  } catch {
    return null;
  }
}
