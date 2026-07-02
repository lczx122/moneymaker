import { analyzeSentiment, extractTickers } from './sentiment';
import type { Post } from './types';

/**
 * Deterministic sample corpus — used when no X API token is configured or the
 * API is unreachable, so the dashboard is always demonstrable. Clearly flagged
 * as sample data in the UI; never silently mixed with live posts.
 */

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

const TICKERS = [
  'TSLA', 'NVDA', 'AAPL', 'SPY', 'AMD', 'MSFT', 'PLTR', 'COIN', 'QQQ', 'META',
  'AMZN', 'SOFI', 'HOOD', 'GME', 'MSTR', 'GOOGL', 'NFLX', 'ARM',
];

// Weighted so a few names dominate, like a real trader's feed.
const TICKER_WEIGHTS = [18, 16, 10, 12, 9, 7, 8, 6, 8, 5, 5, 4, 4, 3, 5, 4, 3, 3];

const BULLISH_TMPL = [
  '$T breaking out of the range on volume. This is the setup I have been waiting for 🚀',
  'Added more $T on the dip. Undervalued at these levels, market is asleep',
  '$T earnings beat and guidance raised. Longs eating good tonight 📈',
  'Massive accumulation on $T all week. Smart money knows something',
  '$T reclaimed the 50dma with strength. Momentum shifting bullish',
  'Loaded $T calls this morning. Risk/reward too good to pass here',
  '$T printing a golden cross on the daily. Trend followers about to pile in',
  'The $T squeeze setup is textbook. Shorts are trapped above $N',
  '$T bounced perfectly off support. Buyers stepped in exactly where they should 💪',
  'New ATH for $T and still cheap vs peers. This grind higher continues',
  '$T volume profile is screaming accumulation. Very bullish into next week',
  'Bought the dip on $T. When everyone panics, I get paid',
];

const BEARISH_TMPL = [
  '$T rejected at resistance again. Third time. Bears in control here 📉',
  'Trimmed my $T. Overvalued and the tape is getting heavy',
  '$T missed on earnings and cut guidance. Bagholders in denial',
  'Distribution everywhere on $T. Smart money is selling into strength',
  '$T lost the 200dma. Breakdown targets $N below',
  'Grabbed $T puts. This bubble finally has a pin 🐻',
  '$T printing a death cross. Downtrend confirmed, do not catch this knife',
  'Short interest on $T rising for good reason. Dilution incoming with that offering',
  '$T bleeding for five straight sessions. No buyers anywhere',
  'Sold all my $T. Warning signs everywhere — weak guidance, insider selling',
  '$T rugged everyone at the open. Capitulation candle if I have ever seen one',
  'Avoid $T here. Overbought, frothy, and the whole sector is fading',
];

const NEUTRAL_TMPL = [
  '$T consolidating between $N and $M. Waiting for the range to resolve',
  'Watching $T into earnings Thursday. No position yet, IV too rich',
  '$T at a decision point on the weekly. Could go either way from here',
  'Interesting volume on $T today. On my watchlist for tomorrow',
  'CPI print tomorrow. Keeping powder dry on $T and $U until after',
  '$T vs $U pair worth watching this quarter. Correlation breaking down',
  'Fed day. Expect chop in $T and everything else. Trade small or not at all',
  'Reviewing my $T thesis this weekend. The chart and the story disagree',
];

const MARKET_TMPL = [
  'Plan the trade, trade the plan. Everything else is noise',
  'Risk management is the only edge that never stops working',
  'Sat on my hands all day. Sometimes the best trade is no trade',
  'Journaling this week: 3 wins, 2 losses, rules followed on all 5. Process over outcome',
  'Reminder: position sizing decides whether a drawdown is a lesson or a funeral',
  'Weekend study: volume precedes price. Always has, always will',
];

function pickTicker(rand: () => number): string {
  const total = TICKER_WEIGHTS.reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (let i = 0; i < TICKERS.length; i++) {
    roll -= TICKER_WEIGHTS[i];
    if (roll <= 0) return TICKERS[i];
  }
  return TICKERS[0];
}

function fill(tmpl: string, rand: () => number): string {
  const t1 = pickTicker(rand);
  let t2 = pickTicker(rand);
  if (t2 === t1) t2 = TICKERS[(TICKERS.indexOf(t1) + 3) % TICKERS.length];
  const base = 20 + Math.floor(rand() * 480);
  // Single-pass replacement — sequential replaceAll would mangle inserted
  // tickers that start with a placeholder letter ($NVDA contains "$N").
  const slots: Record<string, string> = {
    T: `$${t1}`,
    U: `$${t2}`,
    N: String(base),
    M: String(base + 5 + Math.floor(rand() * 40)),
  };
  return tmpl.replace(/\$([TUNM])\b/g, (_, k: string) => slots[k]);
}

const DAY_MS = 86_400_000;

export function generateSamplePosts(count = 640, now = Date.now()): Post[] {
  const rand = mulberry32(0x5e7e17);
  const posts: Post[] = [];
  const spanDays = 540; // ~18 months of history

  // Regime changes: the account's mood drifts over time, like a real trader.
  const regime = (dayAgo: number) => Math.sin(dayAgo / 60) * 0.35 + Math.sin(dayAgo / 17) * 0.2;

  for (let i = 0; i < count; i++) {
    // Recent-heavy distribution: more posts in the last few months.
    const dayAgo = Math.floor(Math.pow(rand(), 1.45) * spanDays);
    const date = new Date(now - dayAgo * DAY_MS);
    const dow = date.getUTCDay();
    // Weekends are quiet: resample most weekend posts onto weekdays.
    if ((dow === 0 || dow === 6) && rand() < 0.72) {
      date.setUTCDate(date.getUTCDate() + (dow === 0 ? 1 : 2));
    }
    // Posting clusters around US market hours (13:30–21:00 UTC), some pre/after market.
    const r = rand();
    const hour = r < 0.55 ? 13 + Math.floor(rand() * 8) : r < 0.75 ? 11 + Math.floor(rand() * 2) : Math.floor(rand() * 24);
    date.setUTCHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60), 0);
    if (date.getTime() > now) date.setTime(now - Math.floor(rand() * DAY_MS));

    const mood = regime(dayAgo) + (rand() - 0.5) * 0.9;
    const roll = rand();
    let tmpl: string;
    if (roll < 0.12) tmpl = MARKET_TMPL[Math.floor(rand() * MARKET_TMPL.length)];
    else if (mood > 0.15) tmpl = BULLISH_TMPL[Math.floor(rand() * BULLISH_TMPL.length)];
    else if (mood < -0.15) tmpl = BEARISH_TMPL[Math.floor(rand() * BEARISH_TMPL.length)];
    else tmpl = NEUTRAL_TMPL[Math.floor(rand() * NEUTRAL_TMPL.length)];

    const text = fill(tmpl, rand);
    const sentiment = analyzeSentiment(text);

    // Engagement: base audience + extremity bonus + rare viral outliers.
    const base = 40 + rand() * 220;
    const extremity = 1 + Math.abs(sentiment.score) * 2.2;
    const viral = rand() < 0.04 ? 6 + rand() * 20 : 1;
    const likes = Math.round(base * extremity * viral * (0.6 + rand() * 0.8));
    posts.push({
      id: `sample-${i}`,
      text,
      createdAt: date.toISOString(),
      metrics: {
        likes,
        reposts: Math.round(likes * (0.12 + rand() * 0.18)),
        replies: Math.round(likes * (0.08 + rand() * 0.22)),
        quotes: Math.round(likes * (0.02 + rand() * 0.06)),
      },
      tickers: extractTickers(text),
      sentiment,
    });
  }

  return posts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
