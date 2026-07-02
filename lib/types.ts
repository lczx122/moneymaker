/** Shared shapes between the feed API and the dashboard. */

export type SentimentLabel = 'bullish' | 'neutral' | 'bearish';

export interface Sentiment {
  /** Normalized score in [-1, 1]; positive = bullish. */
  score: number;
  label: SentimentLabel;
  /** Lexicon hits that drove the score, for the post inspector. */
  terms: string[];
}

export interface PostMetrics {
  likes: number;
  reposts: number;
  replies: number;
  quotes: number;
}

export interface Post {
  id: string;
  text: string;
  /** ISO timestamp. */
  createdAt: string;
  metrics: PostMetrics;
  /** Cashtags mentioned, upper-cased without `$`. */
  tickers: string[];
  sentiment: Sentiment;
}

export interface FeedResponse {
  source: 'live' | 'sample';
  username: string;
  displayName: string;
  fetchedAt: string;
  postCount: number;
  posts: Post[];
  /** Present when live fetching failed and we fell back to sample data. */
  note?: string;
}

export const engagement = (m: PostMetrics) => m.likes + m.reposts * 2 + m.replies + m.quotes;
