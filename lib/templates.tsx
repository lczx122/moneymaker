import type { ReactElement } from 'react';

export interface OgParams {
  title: string;
  subtitle?: string;
  site?: string;
  logo?: string;
  theme: 'dark' | 'light';
  accent: string;
  watermark: boolean;
}

export const TEMPLATE_NAMES = ['gradient', 'blog', 'minimal', 'split', 'terminal'] as const;
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

const W = 1200;
const H = 630;

function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function titleSize(title: string): number {
  if (title.length > 90) return 46;
  if (title.length > 60) return 56;
  return 68;
}

function Watermark({ dark }: { dark: boolean }) {
  return (
    <div
      style={{
        position: 'absolute',
        bottom: 24,
        right: 28,
        display: 'flex',
        alignItems: 'center',
        padding: '8px 16px',
        borderRadius: 999,
        fontSize: 20,
        fontWeight: 700,
        color: dark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.65)',
        backgroundColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.07)',
      }}
    >
      made with OGSmith
    </div>
  );
}

function Logo({ src }: { src: string }) {
  return (
    <img
      src={src}
      width={64}
      height={64}
      style={{ borderRadius: 12, objectFit: 'contain' }}
    />
  );
}

function gradient(p: OgParams): ReactElement {
  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 64,
        fontFamily: 'Inter',
        color: '#ffffff',
        backgroundColor: '#0b0b14',
        backgroundImage: `linear-gradient(135deg, ${p.accent} 0%, #0b0b14 65%)`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        {p.logo ? <Logo src={p.logo} /> : null}
        {p.site ? (
          <div style={{ display: 'flex', fontSize: 30, fontWeight: 700, opacity: 0.92 }}>{p.site}</div>
        ) : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 1000 }}>
        <div style={{ display: 'flex', fontSize: titleSize(p.title), fontWeight: 700, lineHeight: 1.12 }}>
          {p.title}
        </div>
        {p.subtitle ? (
          <div style={{ display: 'flex', fontSize: 32, opacity: 0.82, lineHeight: 1.35 }}>{p.subtitle}</div>
        ) : null}
      </div>
      {p.watermark ? <Watermark dark /> : null}
    </div>
  );
}

function blog(p: OgParams): ReactElement {
  const dark = p.theme === 'dark';
  const bg = dark ? '#101018' : '#fafaf7';
  const fg = dark ? '#f4f4f5' : '#18181b';
  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        fontFamily: 'Inter',
        backgroundColor: bg,
        color: fg,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        {p.logo ? (
          <Logo src={p.logo} />
        ) : (
          <div style={{ display: 'flex', width: 22, height: 22, borderRadius: 999, backgroundColor: p.accent }} />
        )}
        {p.site ? <div style={{ display: 'flex', fontSize: 30, fontWeight: 700 }}>{p.site}</div> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1020 }}>
        <div style={{ display: 'flex', fontSize: titleSize(p.title), fontWeight: 700, lineHeight: 1.12, letterSpacing: -1 }}>
          {p.title}
        </div>
        {p.subtitle ? (
          <div style={{ display: 'flex', fontSize: 32, opacity: 0.72, lineHeight: 1.4 }}>{p.subtitle}</div>
        ) : null}
      </div>
      <div style={{ display: 'flex', width: 220, height: 10, borderRadius: 999, backgroundColor: p.accent }} />
      {p.watermark ? <Watermark dark={dark} /> : null}
    </div>
  );
}

function minimal(p: OgParams): ReactElement {
  const dark = p.theme === 'dark';
  const bg = dark ? '#0a0a0a' : '#ffffff';
  const fg = dark ? '#fafafa' : '#111111';
  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 80,
        fontFamily: 'Inter',
        backgroundColor: bg,
        color: fg,
      }}
    >
      {p.logo ? (
        <div style={{ display: 'flex', marginBottom: 36 }}>
          <Logo src={p.logo} />
        </div>
      ) : null}
      <div
        style={{
          display: 'flex',
          fontSize: titleSize(p.title),
          fontWeight: 700,
          lineHeight: 1.15,
          textAlign: 'center',
          maxWidth: 1000,
          letterSpacing: -1,
        }}
      >
        {p.title}
      </div>
      <div style={{ display: 'flex', width: 140, height: 8, borderRadius: 999, backgroundColor: p.accent, marginTop: 38 }} />
      {p.subtitle ? (
        <div style={{ display: 'flex', fontSize: 30, opacity: 0.65, marginTop: 34, textAlign: 'center', maxWidth: 900 }}>
          {p.subtitle}
        </div>
      ) : null}
      {p.site ? (
        <div style={{ position: 'absolute', bottom: 40, display: 'flex', fontSize: 26, fontWeight: 700, opacity: 0.55 }}>
          {p.site}
        </div>
      ) : null}
      {p.watermark ? <Watermark dark={dark} /> : null}
    </div>
  );
}

function split(p: OgParams): ReactElement {
  const dark = p.theme === 'dark';
  const bg = dark ? '#101018' : '#ffffff';
  const fg = dark ? '#f4f4f5' : '#18181b';
  return (
    <div style={{ width: W, height: H, display: 'flex', fontFamily: 'Inter', backgroundColor: bg, color: fg }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 64,
          width: 760,
          height: H,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          {p.logo ? <Logo src={p.logo} /> : null}
          {p.site ? <div style={{ display: 'flex', fontSize: 28, fontWeight: 700, opacity: 0.85 }}>{p.site}</div> : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', fontSize: Math.min(titleSize(p.title), 58), fontWeight: 700, lineHeight: 1.14, letterSpacing: -1 }}>
            {p.title}
          </div>
          {p.subtitle ? (
            <div style={{ display: 'flex', fontSize: 28, opacity: 0.7, lineHeight: 1.4 }}>{p.subtitle}</div>
          ) : null}
        </div>
        <div style={{ display: 'flex' }} />
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 440,
          height: H,
          backgroundColor: p.accent,
          backgroundImage: `linear-gradient(160deg, ${p.accent} 0%, ${alpha(p.accent, 0.6)} 100%)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 260,
            height: 260,
            borderRadius: 999,
            backgroundColor: 'rgba(255,255,255,0.18)',
            border: '6px solid rgba(255,255,255,0.4)',
          }}
        />
      </div>
      {p.watermark ? <Watermark dark={dark} /> : null}
    </div>
  );
}

function terminal(p: OgParams): ReactElement {
  return (
    <div
      style={{
        width: W,
        height: H,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Inter',
        backgroundColor: '#0d1117',
        backgroundImage: `radial-gradient(circle at 20% 10%, ${alpha(p.accent, 0.25)} 0%, rgba(13,17,23,0) 55%)`,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 1020,
          borderRadius: 18,
          backgroundColor: '#161b22',
          border: '1px solid #30363d',
          boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '20px 26px',
            borderBottom: '1px solid #30363d',
          }}
        >
          <div style={{ display: 'flex', width: 16, height: 16, borderRadius: 999, backgroundColor: '#ff5f57' }} />
          <div style={{ display: 'flex', width: 16, height: 16, borderRadius: 999, backgroundColor: '#febc2e' }} />
          <div style={{ display: 'flex', width: 16, height: 16, borderRadius: 999, backgroundColor: '#28c840' }} />
          {p.site ? (
            <div style={{ display: 'flex', marginLeft: 18, fontSize: 22, color: '#8b949e' }}>{p.site}</div>
          ) : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '44px 48px 56px' }}>
          <div style={{ display: 'flex', fontSize: 26, color: p.accent, fontWeight: 700 }}>$</div>
          <div
            style={{
              display: 'flex',
              fontSize: Math.min(titleSize(p.title), 56),
              fontWeight: 700,
              color: '#e6edf3',
              lineHeight: 1.18,
            }}
          >
            {p.title}
          </div>
          {p.subtitle ? (
            <div style={{ display: 'flex', fontSize: 28, color: '#8b949e', lineHeight: 1.4 }}>{p.subtitle}</div>
          ) : null}
        </div>
      </div>
      {p.watermark ? <Watermark dark /> : null}
    </div>
  );
}

const templates: Record<TemplateName, (p: OgParams) => ReactElement> = {
  gradient,
  blog,
  minimal,
  split,
  terminal,
};

export function renderTemplate(name: string, p: OgParams): ReactElement {
  const fn = templates[(TEMPLATE_NAMES as readonly string[]).includes(name) ? (name as TemplateName) : 'gradient'];
  return fn(p);
}
