import { NextRequest } from 'next/server';
import '@/lib/proxy';
import { fetchHistory, SYMBOL_RE } from '@/lib/stooq';
import type { HistoryResponse } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MIN_DAYS = 10;
const MAX_DAYS = 730;
const DEFAULT_DAYS = 400;

/** GET /api/history?symbol=AAPL&days=400 — daily closes for charts. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const symbol = q.get('symbol')?.trim() ?? '';
  if (!SYMBOL_RE.test(symbol)) {
    return Response.json({ error: 'Pass a valid ?symbol=' }, { status: 400 });
  }
  const days = Math.min(MAX_DAYS, Math.max(MIN_DAYS, Number(q.get('days')) || DEFAULT_DAYS));

  const { points, demo } = await fetchHistory(symbol, days);
  const body: HistoryResponse = { symbol: symbol.toUpperCase(), points, demo };
  return Response.json(body, {
    headers: { 'Cache-Control': 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600' },
  });
}
