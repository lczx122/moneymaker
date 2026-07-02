import '@/lib/proxy';
import { getFeed } from '@/lib/xfeed';

export const dynamic = 'force-dynamic';

/** GET /api/feed — the analyzed post feed (live from X when configured, sample otherwise). */
export async function GET() {
  const feed = await getFeed();
  return Response.json(feed, {
    headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' },
  });
}
