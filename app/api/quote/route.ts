import { NextRequest } from 'next/server';
import '@/lib/proxy';
import { fetchQuotes, SYMBOL_RE } from '@/lib/stooq';

export const dynamic = 'force-dynamic';

const MAX_SYMBOLS = 30;

/** GET /api/quote?symbols=AAPL,MSFT — delayed snapshot quotes, no key required. */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('symbols') ?? '';
  const symbols = [...new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))];

  if (symbols.length === 0) {
    return Response.json({ error: 'Pass ?symbols=AAPL,MSFT' }, { status: 400 });
  }
  if (symbols.length > MAX_SYMBOLS) {
    return Response.json({ error: `At most ${MAX_SYMBOLS} symbols per request.` }, { status: 400 });
  }
  const bad = symbols.find((s) => !SYMBOL_RE.test(s));
  if (bad) {
    return Response.json({ error: `Invalid symbol: ${bad}` }, { status: 400 });
  }

  const { quotes, demo } = await fetchQuotes(symbols);
  return Response.json(
    { quotes: quotes.map((q) => (demo ? { ...q, demo: true } : q)), demo },
    { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=120' } }
  );
}
