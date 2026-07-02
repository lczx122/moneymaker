'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HistoryPoint, HistoryResponse, Quote } from '@/lib/types';

/* ------------------------------------------------------------------ */
/* State & storage                                                     */
/* ------------------------------------------------------------------ */

interface Holding {
  symbol: string;
  shares?: number;
  cost?: number; // average cost per share
}

const STORAGE_KEY = 'serenity.watchlist.v1';
const DEFAULT_LIST: Holding[] = [{ symbol: 'AAPL' }, { symbol: 'MSFT' }, { symbol: 'NVDA' }, { symbol: 'SPY' }];
const SYMBOL_RE = /^[A-Za-z0-9^][A-Za-z0-9^.\-]{0,15}$/;
const REFRESH_MS = 60_000;
const HISTORY_DAYS = 400;

function loadStored(): Holding[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter((h): h is Holding => h && typeof h.symbol === 'string' && SYMBOL_RE.test(h.symbol))
      .map((h) => ({
        symbol: h.symbol.toUpperCase(),
        shares: typeof h.shares === 'number' && h.shares > 0 ? h.shares : undefined,
        cost: typeof h.cost === 'number' && h.cost > 0 ? h.cost : undefined,
      }));
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

/** Bare tickers are US listings priced in dollars; suffixed ones (sap.de) keep a plain number. */
const isUS = (symbol: string) => !symbol.includes('.');

function fmtNum(n: number, dp?: number): string {
  const digits = dp ?? (Math.abs(n) < 1 ? 4 : 2);
  return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const fmtPrice = (symbol: string, n: number) => (isUS(symbol) ? `$${fmtNum(n)}` : fmtNum(n));

function fmtSigned(n: number, prefix = '', dp?: number): string {
  return `${n >= 0 ? '+' : '−'}${prefix}${fmtNum(Math.abs(n), dp)}`;
}

/** Percentages always read best at two decimals, even below 1. */
const fmtPct = (n: number) => `${fmtSigned(n, '', 2)}%`;

const trend = (n: number) => (n > 0 ? 'up' : n < 0 ? 'down' : 'flat');

/* ------------------------------------------------------------------ */
/* Derived numbers                                                     */
/* ------------------------------------------------------------------ */

interface RowData {
  holding: Holding;
  quote?: Quote;
  history?: HistoryPoint[];
  change?: number; // day change, absolute
  changePct?: number;
  value?: number; // shares × price
  dayValue?: number; // shares × change
  gain?: number; // (price − cost) × shares
  gainPct?: number;
}

function computeRow(holding: Holding, quote?: Quote, history?: HistoryPoint[]): RowData {
  const row: RowData = { holding, quote, history };
  const price = quote?.price;
  if (price === undefined) return row;

  if (history && history.length >= 2) {
    const last = history[history.length - 1];
    // If the feed's history already includes today's bar, compare against the bar before it.
    const prev = quote?.date && last.date === quote.date ? history[history.length - 2] : last;
    if (prev.close > 0) {
      row.change = price - prev.close;
      row.changePct = (row.change / prev.close) * 100;
    }
  }
  if (holding.shares) {
    row.value = holding.shares * price;
    if (row.change !== undefined) row.dayValue = holding.shares * row.change;
    if (holding.cost) {
      row.gain = (price - holding.cost) * holding.shares;
      row.gainPct = ((price - holding.cost) / holding.cost) * 100;
    }
  }
  return row;
}

/* ------------------------------------------------------------------ */
/* Charts (plain SVG, no dependencies)                                 */
/* ------------------------------------------------------------------ */

function linePath(points: HistoryPoint[], w: number, h: number, pad = 2): string {
  const closes = points.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const span = max - min || 1;
  const step = (w - pad * 2) / Math.max(1, points.length - 1);
  return closes
    .map((c, i) => {
      const x = pad + i * step;
      const y = pad + (1 - (c - min) / span) * (h - pad * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join('');
}

function Sparkline({ points }: { points: HistoryPoint[] }) {
  const recent = points.slice(-30);
  if (recent.length < 2) return <span className="spark spark-empty" />;
  const dir = trend(recent[recent.length - 1].close - recent[0].close);
  return (
    <svg className={`spark spark-${dir}`} viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden>
      <path d={linePath(recent, 120, 36)} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const RANGES = [
  { label: '1M', days: 22 },
  { label: '3M', days: 66 },
  { label: '1Y', days: 260 },
] as const;

function DetailChart({ symbol, points, days }: { symbol: string; points: HistoryPoint[]; days: number }) {
  const slice = points.slice(-days);
  if (slice.length < 2) return <p className="muted">Not enough history to draw a chart.</p>;
  const closes = slice.map((p) => p.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const dir = trend(closes[closes.length - 1] - closes[0]);
  const d = linePath(slice, 800, 220, 6);
  return (
    <figure className={`chart chart-${dir}`}>
      <svg viewBox="0 0 800 220" preserveAspectRatio="none" role="img" aria-label={`${symbol} price chart`}>
        <path d={`${d}L794,214L6,214Z`} className="chart-area" stroke="none" />
        <path d={d} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <figcaption>
        <span>
          {slice[0].date} → {slice[slice.length - 1].date}
        </span>
        <span>
          low {fmtPrice(symbol, min)} · high {fmtPrice(symbol, max)}
        </span>
      </figcaption>
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function Tracker() {
  const [list, setList] = useState<Holding[]>(DEFAULT_LIST);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [histories, setHistories] = useState<Record<string, HistoryPoint[]>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [rangeDays, setRangeDays] = useState<number>(66);
  const [symbolInput, setSymbolInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [demoMode, setDemoMode] = useState(false);

  const loadedRef = useRef(false);
  const pendingHistory = useRef(new Set<string>());

  // Hydrate from localStorage once, then persist on every change.
  useEffect(() => {
    const stored = loadStored();
    if (stored) setList(stored);
    loadedRef.current = true;
  }, []);

  useEffect(() => {
    if (!loadedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Storage full or blocked — the session still works, it just won't persist.
    }
  }, [list]);

  const symbolsKey = useMemo(() => list.map((h) => h.symbol).join(','), [list]);

  const refreshQuotes = useCallback(async () => {
    if (!symbolsKey) return;
    setRefreshing(true);
    try {
      const res = await fetch(`/api/quote?symbols=${encodeURIComponent(symbolsKey)}`);
      if (!res.ok) return;
      const data: { quotes: Quote[]; demo?: boolean } = await res.json();
      setQuotes((prev) => {
        const next = { ...prev };
        for (const q of data.quotes) next[q.symbol] = q;
        return next;
      });
      setDemoMode(Boolean(data.demo));
      setUpdatedAt(new Date());
    } catch {
      // Network hiccup — keep showing the last quotes.
    } finally {
      setRefreshing(false);
    }
  }, [symbolsKey]);

  useEffect(() => {
    refreshQuotes();
    const id = setInterval(refreshQuotes, REFRESH_MS);
    return () => clearInterval(id);
  }, [refreshQuotes]);

  // Fetch history lazily for any symbol that doesn't have one yet.
  useEffect(() => {
    for (const { symbol } of list) {
      if (histories[symbol] || pendingHistory.current.has(symbol)) continue;
      pendingHistory.current.add(symbol);
      fetch(`/api/history?symbol=${encodeURIComponent(symbol)}&days=${HISTORY_DAYS}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: HistoryResponse | null) => {
          if (data?.points) setHistories((prev) => ({ ...prev, [data.symbol]: data.points }));
        })
        .catch(() => undefined)
        .finally(() => pendingHistory.current.delete(symbol));
    }
  }, [list, histories]);

  const rows = useMemo(
    () => list.map((h) => computeRow(h, quotes[h.symbol], histories[h.symbol])),
    [list, quotes, histories]
  );

  const totals = useMemo(() => {
    const held = rows.filter((r) => r.value !== undefined);
    if (held.length === 0) return null;
    const value = held.reduce((sum, r) => sum + (r.value ?? 0), 0);
    const day = held.reduce((sum, r) => sum + (r.dayValue ?? 0), 0);
    const withCost = held.filter((r) => r.gain !== undefined);
    const gain = withCost.length ? withCost.reduce((sum, r) => sum + (r.gain ?? 0), 0) : undefined;
    const costBasis = withCost.reduce((sum, r) => sum + (r.holding.cost ?? 0) * (r.holding.shares ?? 0), 0);
    return {
      value,
      day,
      dayPct: value - day > 0 ? (day / (value - day)) * 100 : 0,
      gain,
      gainPct: gain !== undefined && costBasis > 0 ? (gain / costBasis) * 100 : undefined,
    };
  }, [rows]);

  function addSymbol(e: React.FormEvent) {
    e.preventDefault();
    const symbol = symbolInput.trim().toUpperCase();
    if (!SYMBOL_RE.test(symbol)) {
      setFormError('Tickers look like AAPL, BRK-B or SAP.DE');
      return;
    }
    if (list.some((h) => h.symbol === symbol)) {
      setFormError(`${symbol} is already on your list.`);
      return;
    }
    setList((prev) => [...prev, { symbol }]);
    setSymbolInput('');
    setFormError(null);
    setExpanded(symbol);
  }

  function removeSymbol(symbol: string) {
    setList((prev) => prev.filter((h) => h.symbol !== symbol));
    if (expanded === symbol) setExpanded(null);
  }

  function updateHolding(symbol: string, patch: Partial<Holding>) {
    setList((prev) => prev.map((h) => (h.symbol === symbol ? { ...h, ...patch } : h)));
  }

  const parseAmount = (v: string) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  return (
    <div className="tracker container">
      {demoMode && (
        <p className="notice" role="status">
          The market feed isn&apos;t reachable right now, so you&apos;re seeing <strong>sample data</strong>. Your
          watchlist is safe — real prices return automatically once the feed is back.
        </p>
      )}

      {totals && (
        <section className="summary" aria-label="Portfolio summary">
          <div className="summary-card">
            <span className="summary-label">Portfolio value</span>
            <span className="summary-value">${fmtNum(totals.value)}</span>
          </div>
          <div className="summary-card">
            <span className="summary-label">Today</span>
            <span className={`summary-value tone-${trend(totals.day)}`}>
              {fmtSigned(totals.day, '$')}
              <small> {fmtPct(totals.dayPct)}</small>
            </span>
          </div>
          {totals.gain !== undefined && (
            <div className="summary-card">
              <span className="summary-label">All-time gain</span>
              <span className={`summary-value tone-${trend(totals.gain)}`}>
                {fmtSigned(totals.gain, '$')}
                {totals.gainPct !== undefined && <small> {fmtPct(totals.gainPct)}</small>}
              </span>
            </div>
          )}
        </section>
      )}

      <form className="add-form" onSubmit={addSymbol}>
        <input
          type="text"
          value={symbolInput}
          onChange={(e) => {
            setSymbolInput(e.target.value);
            setFormError(null);
          }}
          placeholder="Add a ticker — AAPL, VTI, SAP.DE…"
          aria-label="Ticker symbol"
          maxLength={16}
        />
        <button type="submit" className="btn">
          Watch
        </button>
        <div className="add-form-side">
          <button
            type="button"
            className="btn btn-quiet"
            onClick={refreshQuotes}
            disabled={refreshing}
            title="Refresh quotes"
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          {updatedAt && <span className="muted">updated {updatedAt.toLocaleTimeString()}</span>}
        </div>
      </form>
      {formError && <p className="form-error">{formError}</p>}

      {list.length === 0 ? (
        <p className="empty">Your list is empty. Add a ticker above and take a breath.</p>
      ) : (
        <ul className="rows">
          {rows.map((row) => {
            const { holding, quote, history } = row;
            const symbol = holding.symbol;
            const open = expanded === symbol;
            return (
              <li key={symbol} className={`row ${open ? 'row-open' : ''}`}>
                <div className="row-main">
                  <button
                    type="button"
                    className="row-hit"
                    onClick={() => setExpanded(open ? null : symbol)}
                    aria-expanded={open}
                  >
                    <span className="row-id">
                      <span className="row-symbol">{symbol}</span>
                      <span className="row-name">{quote?.name ?? ' '}</span>
                    </span>
                    <span className="row-spark">{history ? <Sparkline points={history} /> : <span className="spark spark-empty" />}</span>
                    <span className="row-price">
                      {quote?.price !== undefined ? fmtPrice(symbol, quote.price) : '—'}
                      {row.changePct !== undefined && (
                        <span className={`chip tone-${trend(row.changePct)}`}>{fmtPct(row.changePct)}</span>
                      )}
                    </span>
                    <span className="row-holding">
                      {row.value !== undefined ? (
                        <>
                          <span>${fmtNum(row.value)}</span>
                          {row.gain !== undefined && (
                            <small className={`tone-${trend(row.gain)}`}>{fmtSigned(row.gain, '$')}</small>
                          )}
                        </>
                      ) : (
                        <small className="muted">watching</small>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="row-remove"
                    onClick={() => removeSymbol(symbol)}
                    aria-label={`Remove ${symbol}`}
                    title={`Remove ${symbol}`}
                  >
                    ×
                  </button>
                </div>

                {open && (
                  <div className="row-detail">
                    <div className="range-bar" role="group" aria-label="Chart range">
                      {RANGES.map((r) => (
                        <button
                          key={r.label}
                          type="button"
                          className={`range-btn ${rangeDays === r.days ? 'range-active' : ''}`}
                          onClick={() => setRangeDays(r.days)}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                    {history ? (
                      <DetailChart symbol={symbol} points={history} days={rangeDays} />
                    ) : (
                      <p className="muted">Loading history…</p>
                    )}
                    <div className="holding-edit">
                      <label>
                        Shares
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={holding.shares ?? ''}
                          placeholder="0"
                          onChange={(e) => updateHolding(symbol, { shares: parseAmount(e.target.value) })}
                        />
                      </label>
                      <label>
                        Avg cost / share
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={holding.cost ?? ''}
                          placeholder="0.00"
                          onChange={(e) => updateHolding(symbol, { cost: parseAmount(e.target.value) })}
                        />
                      </label>
                      <span className="muted holding-hint">
                        {holding.shares
                          ? 'Counted in your portfolio summary above.'
                          : 'Optional — add shares to track this in your portfolio.'}
                      </span>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
