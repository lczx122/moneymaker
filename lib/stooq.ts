import type { HistoryPoint, Quote } from './types';

/**
 * Market data comes from stooq.com — free CSV endpoints, no API key.
 * Quotes are delayed. When the feed is unreachable (offline dev, blocked
 * network) we fall back to deterministic sample data flagged `demo: true`
 * so the app stays fully usable.
 */

const QUOTE_URL = 'https://stooq.com/q/l/';
const HISTORY_URL = 'https://stooq.com/q/d/l/';
const FETCH_TIMEOUT_MS = 8000;

export const SYMBOL_RE = /^[a-z0-9^][a-z0-9^.\-]{0,15}$/i;

/** Stooq wants an exchange suffix; bare tickers are treated as US listings. */
export function toStooqSymbol(raw: string): string {
  const s = raw.trim().toLowerCase();
  return s.includes('.') || s.startsWith('^') ? s : `${s}.us`;
}

function num(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const t = v.trim();
  if (!t || t === 'N/D' || t === 'N/A') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

async function fetchCsv(url: string): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'serenity-stock-tracker' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`upstream ${res.status}`);
  return res.text();
}

/** Parse the snapshot CSV (with header row) into quotes keyed back to the requested symbols. */
export function parseQuoteCsv(csv: string, requested: string[]): Quote[] {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error('empty quote csv');
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const iSymbol = col('symbol');
  const iClose = col('close');
  if (iSymbol < 0 || iClose < 0) throw new Error('unexpected quote csv header');
  const iDate = col('date');
  const iTime = col('time');
  const iOpen = col('open');
  const iHigh = col('high');
  const iLow = col('low');
  const iVolume = col('volume');
  const iName = col('name');

  const bySymbol = new Map<string, string[]>();
  for (const line of lines.slice(1)) {
    const cells = line.split(',');
    // `name` is the last column and may itself contain commas — re-join the tail.
    if (iName >= 0 && cells.length > header.length) {
      cells.splice(iName, cells.length - header.length + 1, cells.slice(iName).join(','));
    }
    const sym = cells[iSymbol]?.trim().toLowerCase();
    if (sym) bySymbol.set(sym, cells);
  }

  return requested.map((symbol) => {
    const cells = bySymbol.get(toStooqSymbol(symbol));
    const display = symbol.toUpperCase();
    if (!cells) return { symbol: display };
    const date = cells[iDate]?.trim();
    return {
      symbol: display,
      name: iName >= 0 ? cells[iName]?.trim() || undefined : undefined,
      date: date && date !== 'N/D' ? date : undefined,
      time: cells[iTime]?.trim() || undefined,
      open: num(cells[iOpen]),
      high: num(cells[iHigh]),
      low: num(cells[iLow]),
      price: num(cells[iClose]),
      volume: num(cells[iVolume]),
    };
  });
}

/** Parse the daily-history CSV (Date,Open,High,Low,Close,Volume). */
export function parseHistoryCsv(csv: string): HistoryPoint[] {
  const lines = csv.trim().split(/\r?\n/);
  const points: HistoryPoint[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split(',');
    const date = cells[0]?.trim();
    const close = num(cells[4]);
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && close !== undefined) {
      points.push({ date, close });
    }
  }
  return points;
}

export async function fetchQuotes(symbols: string[]): Promise<{ quotes: Quote[]; demo: boolean }> {
  const list = symbols.map(toStooqSymbol).join(',');
  const url = `${QUOTE_URL}?s=${encodeURIComponent(list)}&f=sd2t2ohlcvn&h&e=csv`;
  try {
    const csv = await fetchCsv(url);
    return { quotes: parseQuoteCsv(csv, symbols), demo: false };
  } catch {
    return { quotes: symbols.map((s) => demoQuote(s)), demo: true };
  }
}

export async function fetchHistory(symbol: string, days: number): Promise<{ points: HistoryPoint[]; demo: boolean }> {
  const url = `${HISTORY_URL}?s=${encodeURIComponent(toStooqSymbol(symbol))}&i=d`;
  try {
    const csv = await fetchCsv(url);
    return { points: parseHistoryCsv(csv).slice(-days), demo: false };
  } catch {
    return { points: demoHistory(symbol).slice(-days), demo: true };
  }
}

/* ------------------------------------------------------------------ */
/* Demo data: a deterministic random walk seeded by the symbol, so     */
/* the same ticker always draws the same (plausible) chart.            */
/* ------------------------------------------------------------------ */

function seedFrom(symbol: string): number {
  let h = 2166136261;
  for (const ch of symbol.toUpperCase()) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_DAYS = 420;

export function demoHistory(symbol: string): HistoryPoint[] {
  // Collect the last DEMO_DAYS weekdays ending today, then walk a price forward over them.
  const dates: string[] = [];
  const day = new Date();
  while (dates.length < DEMO_DAYS) {
    const dow = day.getUTCDay();
    if (dow !== 0 && dow !== 6) dates.push(day.toISOString().slice(0, 10)); // markets sleep on weekends
    day.setUTCDate(day.getUTCDate() - 1);
  }
  dates.reverse();

  const rand = mulberry32(seedFrom(symbol));
  let price = 25 + rand() * 400;
  const drift = (rand() - 0.42) * 0.003; // slight per-symbol trend, up or down
  return dates.map((date) => {
    price = Math.max(1, price * (1 + drift + (rand() - 0.5) * 0.028));
    return { date, close: Number(price.toFixed(2)) };
  });
}

export function demoQuote(symbol: string): Quote {
  const points = demoHistory(symbol);
  const last = points[points.length - 1];
  return {
    symbol: symbol.toUpperCase(),
    name: `${symbol.toUpperCase()} (sample data)`,
    date: last.date,
    price: last.close,
    demo: true,
  };
}
