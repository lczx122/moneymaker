import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { NextRequest } from 'next/server';
import { loadFonts } from '@/lib/fonts';
import { renderTemplate, type OgParams } from '@/lib/templates';
import { checkAccess } from '@/lib/keys';

export const dynamic = 'force-dynamic';

const HEX = /^#?[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;

function clean(value: string | null, max: number): string | undefined {
  if (!value) return undefined;
  const v = value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
  return v.length > 0 ? v : undefined;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const apiKey = clean(q.get('key'), 100) ?? null;
  const ip =
    req.headers.get('x-nf-client-connection-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';

  let access;
  try {
    access = await checkAccess(apiKey, ip);
  } catch {
    // If the key store is unreachable, fail open on the free tier rather
    // than breaking customers' social cards.
    access = { tier: apiKey ? 'pro' : 'free' } as const;
  }
  if (access.tier === 'denied') {
    return Response.json({ error: access.reason }, { status: apiKey ? 401 : 429 });
  }
  const pro = access.tier === 'pro';

  const accentRaw = clean(q.get('accent'), 7);
  const logo = pro ? clean(q.get('logo'), 500) : undefined;

  const params: OgParams = {
    title: clean(q.get('title'), 160) ?? 'Set a ?title= parameter',
    subtitle: clean(q.get('subtitle'), 220),
    site: clean(q.get('site'), 60),
    logo: logo && /^https?:\/\//.test(logo) ? logo : undefined,
    theme: q.get('theme') === 'light' ? 'light' : 'dark',
    accent: accentRaw && HEX.test(accentRaw) ? (accentRaw.startsWith('#') ? accentRaw : `#${accentRaw}`) : '#6366f1',
    watermark: !pro,
  };

  try {
    const fonts = await loadFonts();
    const svg = await satori(renderTemplate(q.get('template') ?? 'gradient', params), {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'Inter', data: fonts.regular, weight: 400, style: 'normal' },
        { name: 'Inter', data: fonts.bold, weight: 700, style: 'normal' },
      ],
    });
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    return new Response(new Uint8Array(png), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    console.error('og render failed', err);
    return Response.json({ error: 'Image rendering failed.' }, { status: 500 });
  }
}
