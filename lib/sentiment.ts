import type { Sentiment, SentimentLabel } from './types';

/**
 * Lexicon-based sentiment tuned for trader language. Deliberately transparent:
 * every score can be explained by the matched terms (surfaced in the UI), which
 * traders trust more than an opaque model score.
 */

const BULLISH: Record<string, number> = {
  bullish: 3, bull: 2, bulls: 2, moon: 3, mooning: 3, rocket: 2.5, breakout: 2.5,
  rip: 2, ripping: 2.5, ripped: 2, long: 2, longs: 2, calls: 2, call: 1.5,
  buy: 2, buying: 2, bought: 1.5, accumulate: 2, accumulating: 2, adding: 1.5, add: 1,
  undervalued: 2.5, cheap: 1.5, strong: 1.5, strength: 1.5, beat: 2, beats: 2,
  crushed: 2, crushing: 2, printing: 2.5, breakout_confirmed: 3, gains: 2, gain: 1.5,
  winner: 2, winning: 2, higher: 1, rally: 2, rallying: 2.5, squeeze: 2.5,
  ath: 2.5, upgrade: 2, upgraded: 2, oversold: 1.5, bounce: 1.5, bouncing: 2,
  support: 1, reclaim: 1.5, reclaimed: 2, momentum: 1.5, pump: 1.5, pumping: 2,
  green: 1.5, grind: 1, loaded: 1.5, load: 1, dip_bought: 2, btfd: 2.5, send: 1.5,
  parabolic: 2, explosive: 2, accumulation: 1.5, uptrend: 2, golden_cross: 2.5,
  outperform: 2, outperforming: 2, growth: 1, beat_earnings: 3, guidance_raised: 3,
};

const BEARISH: Record<string, number> = {
  bearish: 3, bear: 2, bears: 2, puts: 2, put: 1.5, short: 2, shorting: 2.5, shorts: 1.5,
  sell: 2, selling: 2, sold: 1.5, dump: 2.5, dumping: 2.5, dumped: 2, crash: 3,
  crashing: 3, tank: 2.5, tanking: 2.5, tanked: 2.5, drill: 2, drilling: 2,
  bagholder: 2.5, bagholders: 2.5, bags: 1.5, overvalued: 2.5, bubble: 2, frothy: 1.5,
  red: 1.5, losses: 2, loss: 1.5, loser: 2, losing: 1.5, lower: 1, resistance: 1,
  breakdown: 2.5, miss: 2, missed: 2, downgrade: 2, downgraded: 2, cut: 1.5,
  warning: 1.5, rug: 2.5, rugged: 3, capitulation: 2.5, capitulate: 2.5,
  blood: 2, bleeding: 2, bleed: 1.5, fade: 1.5, fading: 1.5, weak: 1.5, weakness: 1.5,
  overbought: 1.5, rejection: 1.5, rejected: 1.5, downtrend: 2, death_cross: 2.5,
  underperform: 2, underperforming: 2, recession: 2, layoffs: 1.5, dilution: 2,
  offering: 1.5, bankruptcy: 3, insolvent: 3, fraud: 2.5, avoid: 2, trap: 1.5,
  guidance_cut: 3, missed_earnings: 3, exit: 1.5, exited: 1.5, trim: 1, trimmed: 1,
};

const EMOJI: Record<string, number> = {
  '🚀': 2.5, '📈': 2, '🐂': 2, '💎': 1.5, '🙌': 1, '🔥': 1.5, '💪': 1.5, '🟢': 1.5, '⬆️': 1.5,
  '📉': -2.5, '🐻': -2, '🩸': -2, '💀': -2, '🔻': -1.5, '🟥': -1.5, '⬇️': -1.5, '🚨': -1,
};

const NEGATORS = new Set(['not', 'no', 'never', 'isnt', 'aint', 'dont', 'wont', 'cant', 'without', 'stop']);
const INTENSIFIERS: Record<string, number> = {
  very: 1.5, super: 1.5, extremely: 1.8, massively: 1.8, hard: 1.3, huge: 1.4, big: 1.2,
  slightly: 0.5, bit: 0.5, barely: 0.4, kinda: 0.6,
};

// Multi-word phrases checked before tokenization, mapped onto lexicon keys.
const PHRASES: Array<[RegExp, string]> = [
  [/all[\s-]?time high/gi, 'ath'],
  [/golden cross/gi, 'golden_cross'],
  [/death cross/gi, 'death_cross'],
  [/bought the dip/gi, 'dip_bought'],
  [/buy the dip/gi, 'btfd'],
  [/guidance (raised|up)/gi, 'guidance_raised'],
  [/guidance (cut|lowered|down)/gi, 'guidance_cut'],
  [/beat(s)? (on )?earnings/gi, 'beat_earnings'],
  [/miss(ed|es)? (on )?earnings/gi, 'missed_earnings'],
  [/breakout confirmed/gi, 'breakout_confirmed'],
];

const TICKER_RE = /\$([A-Za-z][A-Za-z0-9]{0,9})\b/g;

/** Extract cashtags: $TSLA → TSLA. Pure-number tags ($420) are prices, not tickers. */
export function extractTickers(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(TICKER_RE)) {
    const t = m[1].toUpperCase();
    if (!/^\d+$/.test(t)) out.add(t);
  }
  return [...out];
}

const label = (score: number): SentimentLabel => (score > 0.12 ? 'bullish' : score < -0.12 ? 'bearish' : 'neutral');

export function analyzeSentiment(rawText: string): Sentiment {
  let text = rawText.toLowerCase();
  for (const [re, key] of PHRASES) text = text.replace(re, ` ${key} `);
  // Strip cashtags/urls/mentions so ticker letters don't hit the lexicon.
  text = text
    .replace(/\$[a-z0-9]+/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/@\w+/g, ' ');

  let score = 0;
  const terms: string[] = [];

  for (const [emoji, w] of Object.entries(EMOJI)) {
    const hits = rawText.split(emoji).length - 1;
    if (hits > 0) {
      score += w * Math.min(hits, 3); // an emoji wall counts, but not linearly
      terms.push(emoji);
    }
  }

  const tokens = text.replace(/[^a-z0-9_'\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i].replace(/'/g, '');
    const base = BULLISH[tok] ?? (BEARISH[tok] !== undefined ? -BEARISH[tok] : undefined);
    if (base === undefined) continue;

    let w = base;
    const prev1 = tokens[i - 1]?.replace(/'/g, '');
    const prev2 = tokens[i - 2]?.replace(/'/g, '');
    if (prev1 && INTENSIFIERS[prev1]) w *= INTENSIFIERS[prev1];
    if ((prev1 && NEGATORS.has(prev1)) || (prev2 && NEGATORS.has(prev2))) w *= -0.8;

    score += w;
    terms.push(tok.replace(/_/g, ' '));
  }

  // Normalize: dampen by length so a long rant doesn't out-score a sharp call.
  const norm = Math.tanh(score / (2 * Math.sqrt(Math.max(tokens.length, 6))));
  const rounded = Number(norm.toFixed(3));
  return { score: rounded, label: label(rounded), terms: [...new Set(terms)].slice(0, 8) };
}
