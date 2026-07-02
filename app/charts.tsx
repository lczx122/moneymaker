'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Bucket, ScatterPoint } from '@/lib/analysis';

/* ------------------------------------------------------------------ */
/* Shared plumbing                                                     */
/* ------------------------------------------------------------------ */

/** Measure a container so SVGs render at true pixel size (crisp text, honest hit math). */
export function useMeasure<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

export interface TipRow {
  swatch?: string; // CSS color for the line-key stroke
  name: string;
  value: string;
}

export interface TipState {
  x: number;
  y: number;
  title: string;
  rows: TipRow[];
}

/** One tooltip per card. Values lead; series names follow; line keys, not boxes. */
export function TipBox({ tip }: { tip: TipState | null }) {
  if (!tip) return null;
  const pad = 14;
  const style: React.CSSProperties = {
    left: Math.min(tip.x + pad, typeof window !== 'undefined' ? window.innerWidth - 240 : tip.x),
    top: Math.max(tip.y - 10, 8),
  };
  return (
    <div className="tip" style={style} role="status">
      <div className="tip-title">{tip.title}</div>
      {tip.rows.map((r, i) => (
        <div className="tip-row" key={i}>
          {r.swatch && <span className="tip-key" style={{ background: r.swatch }} />}
          <span className="tip-value">{r.value}</span>
          <span className="tip-name">{r.name}</span>
        </div>
      ))}
    </div>
  );
}

export function useTip(): [TipState | null, (t: TipState | null) => void] {
  const [tip, setTip] = useState<TipState | null>(null);
  return [tip, setTip];
}

export const fmtCompact = (n: number): string => {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `${(n / 1_000).toFixed(0)}K`;
  if (abs >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.round(n)}`;
};

export const fmtScore = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return m * p;
}

const SENTIMENT_COLOR: Record<string, string> = {
  bullish: 'var(--bull)',
  bearish: 'var(--bear)',
  neutral: 'var(--neu-strong)',
};

/* ------------------------------------------------------------------ */
/* Sparkline (stat tiles / ticker rows)                                */
/* ------------------------------------------------------------------ */

export function Sparkline({ values, height = 30, diverging = false }: { values: number[]; height?: number; diverging?: boolean }) {
  const w = 96;
  if (values.length < 2) return <svg width={w} height={height} aria-hidden />;
  const min = diverging ? Math.min(-0.05, ...values) : Math.min(...values);
  const max = diverging ? Math.max(0.05, ...values) : Math.max(...values);
  const span = max - min || 1;
  const px = (i: number) => 3 + (i / (values.length - 1)) * (w - 6);
  const py = (v: number) => 3 + (1 - (v - min) / span) * (height - 6);
  const d = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join('');
  const last = values[values.length - 1];
  const endColor = diverging ? (last >= 0 ? 'var(--bull)' : 'var(--bear)') : 'var(--series-1)';
  return (
    <svg width={w} height={height} aria-hidden className="sparkline">
      {diverging && min < 0 && max > 0 && (
        <line x1={3} x2={w - 3} y1={py(0)} y2={py(0)} stroke="var(--viz-grid)" strokeWidth={1} />
      )}
      <path d={d} fill="none" stroke="var(--viz-deemph)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={px(values.length - 1)} cy={py(last)} r={4} fill={endColor} stroke="var(--viz-surface)" strokeWidth={2} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Sentiment timeline — line vs zero baseline, diverging wash          */
/* ------------------------------------------------------------------ */

export function SentimentTimeline({ buckets, onTip }: { buckets: Bucket[]; onTip: (t: TipState | null) => void }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 240;
  const pad = { l: 44, r: 16, t: 14, b: 26 };
  const live = buckets.filter((b) => b.count > 0);
  const iw = Math.max(10, width - pad.l - pad.r);
  const ih = height - pad.t - pad.b;

  const ext = Math.max(0.3, ...live.map((b) => Math.abs(b.rolling)), ...live.map((b) => Math.abs(b.sentiment)));
  const yMax = Math.min(1, niceMax(ext * 1.1));
  const px = useCallback((i: number) => pad.l + (live.length < 2 ? iw / 2 : (i / (live.length - 1)) * iw), [live.length, iw, pad.l]);
  const py = useCallback((v: number) => pad.t + (1 - (v + yMax) / (2 * yMax)) * ih, [yMax, ih, pad.t]);

  const linePath = live.map((b, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(b.rolling).toFixed(1)}`).join('');
  const areaPath = live.length > 1 ? `${linePath}L${px(live.length - 1).toFixed(1)},${py(0)}L${px(0).toFixed(1)},${py(0)}Z` : '';
  const zeroY = py(0);

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (live.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    let best = 0;
    for (let i = 1; i < live.length; i++) if (Math.abs(px(i) - x) < Math.abs(px(best) - x)) best = i;
    setHover(best);
    const b = live[best];
    onTip({
      x: e.clientX,
      y: e.clientY,
      title: b.label,
      rows: [
        { swatch: b.rolling >= 0 ? 'var(--bull)' : 'var(--bear)', value: fmtScore(b.rolling), name: 'sentiment (smoothed)' },
        { value: fmtScore(b.sentiment), name: 'raw average' },
        { value: String(b.count), name: b.count === 1 ? 'post' : 'posts' },
      ],
    });
  };
  const clear = () => {
    setHover(null);
    onTip(null);
  };

  if (width === 0) return <div ref={ref} className="chart-box" style={{ height }} />;
  if (live.length === 0)
    return (
      <div ref={ref} className="chart-box chart-empty" style={{ height }}>
        No posts in this slice.
      </div>
    );

  const ticks = [-yMax, -yMax / 2, 0, yMax / 2, yMax];
  return (
    <div ref={ref} className="chart-box">
      <svg width={width} height={height} role="img" aria-label="Sentiment over time" onPointerMove={handleMove} onPointerLeave={clear}>
        <clipPath id="clip-above">
          <rect x={0} y={0} width={width} height={zeroY} />
        </clipPath>
        <clipPath id="clip-below">
          <rect x={0} y={zeroY} width={width} height={height - zeroY} />
        </clipPath>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={py(t)} y2={py(t)} stroke={t === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} strokeWidth={1} />
            <text x={pad.l - 8} y={py(t) + 4} textAnchor="end" className="tick">
              {t === 0 ? '0' : fmtScore(t)}
            </text>
          </g>
        ))}
        {areaPath && (
          <>
            <path d={areaPath} fill="var(--bull)" opacity={0.1} clipPath="url(#clip-above)" />
            <path d={areaPath} fill="var(--bear)" opacity={0.1} clipPath="url(#clip-below)" />
          </>
        )}
        <path d={linePath} fill="none" stroke="var(--bull)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" clipPath="url(#clip-above)" />
        <path d={linePath} fill="none" stroke="var(--bear)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" clipPath="url(#clip-below)" />
        {hover !== null && (
          <line x1={px(hover)} x2={px(hover)} y1={pad.t} y2={height - pad.b} stroke="var(--viz-axis)" strokeWidth={1} />
        )}
        {hover !== null && (
          <circle
            cx={px(hover)}
            cy={py(live[hover].rolling)}
            r={5}
            fill={live[hover].rolling >= 0 ? 'var(--bull)' : 'var(--bear)'}
            stroke="var(--viz-surface)"
            strokeWidth={2}
          />
        )}
        {/* end marker + selective direct label */}
        <circle
          cx={px(live.length - 1)}
          cy={py(live[live.length - 1].rolling)}
          r={4.5}
          fill={live[live.length - 1].rolling >= 0 ? 'var(--bull)' : 'var(--bear)'}
          stroke="var(--viz-surface)"
          strokeWidth={2}
        />
        <text
          x={px(live.length - 1) - 6}
          y={py(live[live.length - 1].rolling) - 10}
          textAnchor="end"
          className="direct-label"
        >
          {fmtScore(live[live.length - 1].rolling)}
        </text>
        {live.map((b, i) =>
          i % Math.ceil(live.length / 6) === 0 ? (
            <text key={b.key} x={px(i)} y={height - 8} textAnchor="middle" className="tick">
              {b.label}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Volume columns                                                      */
/* ------------------------------------------------------------------ */

export function VolumeColumns({ buckets, onTip }: { buckets: Bucket[]; onTip: (t: TipState | null) => void }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 170;
  const pad = { l: 40, r: 12, t: 12, b: 26 };
  const iw = Math.max(10, width - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...buckets.map((b) => b.count)));
  const slot = buckets.length ? iw / buckets.length : iw;
  const barW = Math.min(24, Math.max(3, slot - 2)); // 2px surface gap

  if (width === 0) return <div ref={ref} className="chart-box" style={{ height }} />;

  const show = (e: React.PointerEvent | React.FocusEvent, i: number) => {
    setHover(i);
    const b = buckets[i];
    const pt = 'clientX' in e ? { x: e.clientX, y: e.clientY } : centerOf(e.currentTarget as Element);
    onTip({ ...pt, title: b.label, rows: [{ swatch: 'var(--series-1)', value: String(b.count), name: b.count === 1 ? 'post' : 'posts' }] });
  };
  const clear = () => {
    setHover(null);
    onTip(null);
  };

  return (
    <div ref={ref} className="chart-box">
      <svg width={width} height={height} role="img" aria-label="Post volume over time">
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={pad.t + (1 - t / max) * ih} y2={pad.t + (1 - t / max) * ih} stroke={t === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} strokeWidth={1} />
            <text x={pad.l - 8} y={pad.t + (1 - t / max) * ih + 4} textAnchor="end" className="tick">
              {fmtCompact(t)}
            </text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const h = (b.count / max) * ih;
          const x = pad.l + i * slot + (slot - barW) / 2;
          const y = pad.t + ih - h;
          const r = Math.min(4, barW / 2, h);
          return (
            <path
              key={b.key}
              d={`M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + barW - r}Q${x + barW},${y} ${x + barW},${y + r}V${y + h}Z`}
              fill="var(--series-1)"
              opacity={hover === null || hover === i ? 1 : 0.45}
              tabIndex={b.count > 0 ? 0 : -1}
              onPointerMove={(e) => show(e, i)}
              onFocus={(e) => show(e, i)}
              onBlur={clear}
              onPointerLeave={clear}
            />
          );
        })}
        {buckets.map((b, i) =>
          i % Math.ceil(buckets.length / 6) === 0 ? (
            <text key={b.key} x={pad.l + i * slot + slot / 2} y={height - 8} textAnchor="middle" className="tick">
              {b.label}
            </text>
          ) : null
        )}
      </svg>
    </div>
  );
}

function centerOf(el: Element): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top };
}

/* ------------------------------------------------------------------ */
/* Engagement — two series, blue + aqua                                */
/* ------------------------------------------------------------------ */

export function EngagementLines({ buckets, onTip }: { buckets: Bucket[]; onTip: (t: TipState | null) => void }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 220;
  const pad = { l: 48, r: 60, t: 14, b: 26 };
  const live = buckets.filter((b) => b.count > 0);
  const iw = Math.max(10, width - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...live.map((b) => Math.max(b.likes, b.reposts))));
  const px = useCallback((i: number) => pad.l + (live.length < 2 ? iw / 2 : (i / (live.length - 1)) * iw), [live.length, iw, pad.l]);
  const py = useCallback((v: number) => pad.t + (1 - v / max) * ih, [max, ih, pad.t]);

  if (width === 0) return <div ref={ref} className="chart-box" style={{ height }} />;
  if (live.length === 0)
    return (
      <div ref={ref} className="chart-box chart-empty" style={{ height }}>
        No posts in this slice.
      </div>
    );

  const series = [
    { name: 'Likes', color: 'var(--series-1)', get: (b: Bucket) => b.likes },
    { name: 'Reposts', color: 'var(--series-2)', get: (b: Bucket) => b.reposts },
  ];

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    let best = 0;
    for (let i = 1; i < live.length; i++) if (Math.abs(px(i) - x) < Math.abs(px(best) - x)) best = i;
    setHover(best);
    onTip({
      x: e.clientX,
      y: e.clientY,
      title: live[best].label,
      rows: series.map((s) => ({ swatch: s.color, value: fmtCompact(s.get(live[best])), name: s.name.toLowerCase() })),
    });
  };
  const clear = () => {
    setHover(null);
    onTip(null);
  };

  return (
    <div ref={ref} className="chart-box">
      <svg width={width} height={height} role="img" aria-label="Engagement over time" onPointerMove={handleMove} onPointerLeave={clear}>
        {[0, max / 2, max].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={py(t)} y2={py(t)} stroke={t === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} strokeWidth={1} />
            <text x={pad.l - 8} y={py(t) + 4} textAnchor="end" className="tick">
              {fmtCompact(t)}
            </text>
          </g>
        ))}
        {series.map((s) => (
          <path
            key={s.name}
            d={live.map((b, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(s.get(b)).toFixed(1)}`).join('')}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {hover !== null && <line x1={px(hover)} x2={px(hover)} y1={pad.t} y2={height - pad.b} stroke="var(--viz-axis)" strokeWidth={1} />}
        {series.map((s) => (
          <g key={s.name}>
            {hover !== null && (
              <circle cx={px(hover)} cy={py(s.get(live[hover]))} r={5} fill={s.color} stroke="var(--viz-surface)" strokeWidth={2} />
            )}
            <circle cx={px(live.length - 1)} cy={py(s.get(live[live.length - 1]))} r={4.5} fill={s.color} stroke="var(--viz-surface)" strokeWidth={2} />
            {/* direct end labels — the relief channel for the light-mode aqua contrast WARN */}
            <text x={px(live.length - 1) + 9} y={py(s.get(live[live.length - 1])) + 4} className="direct-label">
              {s.name}
            </text>
          </g>
        ))}
        {live.map((b, i) =>
          i % Math.ceil(live.length / 6) === 0 ? (
            <text key={b.key} x={px(i)} y={height - 8} textAnchor="middle" className="tick">
              {b.label}
            </text>
          ) : null
        )}
      </svg>
      <div className="legend">
        {series.map((s) => (
          <span key={s.name} className="legend-item">
            <span className="legend-line" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Activity heatmap — sequential blue ramp                             */
/* ------------------------------------------------------------------ */

const SEQ_STEPS = [100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700];

export function ActivityHeatmap({ grid, max, dow, onTip }: { grid: number[][]; max: number; dow: string[]; onTip: (t: TipState | null) => void }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const padL = 40;
  const padT = 6;
  const cellGap = 2;
  const cellW = Math.max(6, (width - padL - 8) / 24 - cellGap);
  const cellH = 20;
  const height = padT + 7 * (cellH + cellGap) + 26;

  if (width === 0) return <div ref={ref} className="chart-box" style={{ height }} />;

  const fillFor = (v: number) => {
    if (v === 0) return 'var(--viz-cell-empty)';
    const idx = Math.min(SEQ_STEPS.length - 1, Math.floor(Math.sqrt(v / Math.max(max, 1)) * SEQ_STEPS.length));
    return `var(--seq-${SEQ_STEPS[idx]})`;
  };

  const show = (e: React.PointerEvent | React.FocusEvent, d: number, h: number) => {
    const v = grid[d][h];
    const pt = 'clientX' in e ? { x: e.clientX, y: e.clientY } : centerOf(e.currentTarget as Element);
    onTip({
      ...pt,
      title: `${dow[d]} ${h}:00–${h + 1}:00 ET`,
      rows: [{ swatch: fillFor(v), value: String(v), name: v === 1 ? 'post' : 'posts' }],
    });
  };

  return (
    <div ref={ref} className="chart-box">
      <svg width={width} height={height} role="img" aria-label="Posting activity by weekday and hour (Eastern Time)">
        {grid.map((row, d) => (
          <g key={d}>
            <text x={padL - 8} y={padT + d * (cellH + cellGap) + cellH / 2 + 4} textAnchor="end" className="tick">
              {dow[d]}
            </text>
            {row.map((v, h) => (
              <rect
                key={h}
                x={padL + h * (cellW + cellGap)}
                y={padT + d * (cellH + cellGap)}
                width={cellW}
                height={cellH}
                rx={3}
                fill={fillFor(v)}
                tabIndex={v > 0 ? 0 : -1}
                onPointerMove={(e) => show(e, d, h)}
                onFocus={(e) => show(e, d, h)}
                onBlur={() => onTip(null)}
                onPointerLeave={() => onTip(null)}
              />
            ))}
          </g>
        ))}
        {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
          <text key={h} x={padL + h * (cellW + cellGap) + cellW / 2} y={height - 8} textAnchor="middle" className="tick">
            {h}:00
          </text>
        ))}
      </svg>
      <div className="legend">
        <span className="legend-item">fewer</span>
        {[100, 250, 400, 550, 700].map((s) => (
          <span key={s} className="legend-swatch" style={{ background: `var(--seq-${s})` }} />
        ))}
        <span className="legend-item">more · hours in ET</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sentiment vs engagement scatter — nearest-point hover               */
/* ------------------------------------------------------------------ */

export function SentimentScatter({ points, onTip }: { points: ScatterPoint[]; onTip: (t: TipState | null) => void }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 260;
  const pad = { l: 52, r: 16, t: 12, b: 30 };
  const iw = Math.max(10, width - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const yMax = niceMax(Math.max(1, ...points.map((p) => p.y)));
  const px = useCallback((v: number) => pad.l + ((v + 1) / 2) * iw, [iw, pad.l]);
  // sqrt scale tames viral outliers without the lies of a log axis
  const py = useCallback((v: number) => pad.t + (1 - Math.sqrt(v / yMax)) * ih, [yMax, ih, pad.t]);

  const positioned = useMemo(() => points.map((p, i) => ({ ...p, cx: px(p.x), cy: py(p.y), i })), [points, px, py]);

  if (width === 0) return <div ref={ref} className="chart-box" style={{ height }} />;
  if (points.length === 0)
    return (
      <div ref={ref} className="chart-box chart-empty" style={{ height }}>
        No posts in this slice.
      </div>
    );

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best = -1;
    let bestD = Infinity;
    for (const p of positioned) {
      const d = (p.cx - mx) ** 2 + (p.cy - my) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p.i;
      }
    }
    if (best < 0 || bestD > 48 ** 2) {
      setHover(null);
      onTip(null);
      return;
    }
    const p = positioned[best];
    setHover(best);
    onTip({
      x: e.clientX,
      y: e.clientY,
      title: new Date(p.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      rows: [
        { swatch: SENTIMENT_COLOR[p.label], value: fmtScore(p.x), name: p.label },
        { value: fmtCompact(p.y), name: 'engagement' },
        { value: p.text.length > 70 ? `${p.text.slice(0, 70)}…` : p.text, name: '' },
      ],
    });
  };
  const clear = () => {
    setHover(null);
    onTip(null);
  };

  const yTicks = [0, yMax / 4, yMax];
  return (
    <div ref={ref} className="chart-box">
      <svg width={width} height={height} role="img" aria-label="Sentiment versus engagement scatter" onPointerMove={handleMove} onPointerLeave={clear}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={py(t)} y2={py(t)} stroke={t === 0 ? 'var(--viz-axis)' : 'var(--viz-grid)'} strokeWidth={1} />
            <text x={pad.l - 8} y={py(t) + 4} textAnchor="end" className="tick">
              {fmtCompact(t)}
            </text>
          </g>
        ))}
        <line x1={px(0)} x2={px(0)} y1={pad.t} y2={height - pad.b} stroke="var(--viz-grid)" strokeWidth={1} />
        {[-1, -0.5, 0, 0.5, 1].map((t) => (
          <text key={t} x={px(t)} y={height - 8} textAnchor="middle" className="tick">
            {t === 0 ? '0' : fmtScore(t)}
          </text>
        ))}
        <text x={px(-1)} y={pad.t + 2} className="tick" textAnchor="start">
          ← bearish
        </text>
        <text x={px(1)} y={pad.t + 2} className="tick" textAnchor="end">
          bullish →
        </text>
        {positioned.map((p) => (
          <circle
            key={p.id}
            cx={p.cx}
            cy={p.cy}
            r={hover === p.i ? 6 : 4}
            fill={SENTIMENT_COLOR[p.label]}
            stroke="var(--viz-surface)"
            strokeWidth={2}
            opacity={hover === null || hover === p.i ? 0.9 : 0.35}
          />
        ))}
      </svg>
      <div className="legend">
        {(['bullish', 'neutral', 'bearish'] as const).map((l) => (
          <span key={l} className="legend-item">
            <span className="legend-dot" style={{ background: SENTIMENT_COLOR[l] }} />
            {l}
          </span>
        ))}
        <span className="legend-item legend-note">y-axis is √-scaled</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Diverging stacked share bar (bearish ◀ neutral ▶ bullish)           */
/* ------------------------------------------------------------------ */

export function SentimentShareBar({ share }: { share: { bullish: number; neutral: number; bearish: number } }) {
  const total = share.bullish + share.neutral + share.bearish;
  if (!total) return <div className="chart-empty">No posts in this slice.</div>;
  const pct = (n: number) => (n / total) * 100;
  const seg = (n: number, cls: string, name: string) => {
    const p = pct(n);
    return (
      <div className={`share-seg ${cls}`} style={{ width: `${p}%` }} title={`${name}: ${n} posts (${p.toFixed(0)}%)`}>
        {p >= 9 && <span>{p.toFixed(0)}%</span>}
      </div>
    );
  };
  return (
    <div>
      <div className="share-bar" role="img" aria-label={`Sentiment mix: ${share.bearish} bearish, ${share.neutral} neutral, ${share.bullish} bullish`}>
        {seg(share.bearish, 'seg-bear', 'Bearish')}
        {seg(share.neutral, 'seg-neu', 'Neutral')}
        {seg(share.bullish, 'seg-bull', 'Bullish')}
      </div>
      <div className="legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--bear)' }} /> Bearish {share.bearish}
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--neu)' }} /> Neutral {share.neutral}
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: 'var(--bull)' }} /> Bullish {share.bullish}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Horizontal bars (word frequency) — one series, slot-1 hue           */
/* ------------------------------------------------------------------ */

export function WordBars({ words }: { words: Array<{ word: string; count: number }> }) {
  const max = Math.max(1, ...words.map((w) => w.count));
  return (
    <div className="hbars">
      {words.map((w) => (
        <div className="hbar-row" key={w.word}>
          <span className="hbar-label">{w.word}</span>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: `${(w.count / max) * 100}%` }} />
            <span className="hbar-value">{w.count}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Diverging bar (ticker sentiment) — inline element for the board     */
/* ------------------------------------------------------------------ */

export function DivergingBar({ value }: { value: number }) {
  const pct = Math.min(1, Math.abs(value)) * 50;
  return (
    <div className="dbar" role="img" aria-label={`average sentiment ${fmtScore(value)}`}>
      <div className="dbar-mid" />
      {value < 0 ? (
        <div className="dbar-fill dbar-bear" style={{ right: '50%', width: `${pct}%` }} />
      ) : (
        <div className="dbar-fill dbar-bull" style={{ left: '50%', width: `${pct}%` }} />
      )}
    </div>
  );
}
