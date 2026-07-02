import { analyzeSentiment, extractTickers } from './sentiment';
import { generateSamplePosts } from './sample-feed';
import type { FeedResponse, Post } from './types';

/**
 * Live feed via the X API v2 (bearer token). The full timeline is fetched once
 * (X caps the recent-timeline endpoint at ~3200 posts), then kept up to date
 * with cheap incremental `since_id` polls. Everything is cached in module
 * scope; when the API is unavailable we fall back to the sample corpus.
 */

const API = 'https://api.x.com/2';
const USERNAME = (process.env.X_USERNAME ?? 'aleabitoreddit').replace(/^@/, '');
const DISPLAY_NAME = process.env.X_DISPLAY_NAME ?? 'Serenity';
const REFRESH_MS = 120_000; // consider the cache fresh for 2 minutes
const PAGE_SIZE = 100;
const MAX_PAGES = 32;

interface XTweet {
  id: string;
  text: string;
  created_at: string;
  public_metrics?: {
    like_count?: number;
    retweet_count?: number;
    reply_count?: number;
    quote_count?: number;
  };
}

interface Cache {
  userId?: string;
  posts: Post[];
  fetchedAt: number;
  backfilled: boolean;
}

declare global {
  // eslint-disable-next-line no-var
  var __serenityFeedCache: Cache | undefined;
}

const cache = (globalThis.__serenityFeedCache ??= { posts: [], fetchedAt: 0, backfilled: false });

function toPost(t: XTweet): Post {
  const m = t.public_metrics ?? {};
  return {
    id: t.id,
    text: t.text,
    createdAt: t.created_at,
    metrics: {
      likes: m.like_count ?? 0,
      reposts: m.retweet_count ?? 0,
      replies: m.reply_count ?? 0,
      quotes: m.quote_count ?? 0,
    },
    tickers: extractTickers(t.text),
    sentiment: analyzeSentiment(t.text),
  };
}

async function xGet(path: string, token: string): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`X API ${res.status}`);
  return res.json();
}

async function resolveUserId(token: string): Promise<string> {
  if (cache.userId) return cache.userId;
  const data = await xGet(`/users/by/username/${encodeURIComponent(USERNAME)}`, token);
  const id = data?.data?.id;
  if (!id) throw new Error('user not found');
  cache.userId = id;
  return id;
}

async function fetchTimeline(token: string, sinceId?: string): Promise<Post[]> {
  const userId = await resolveUserId(token);
  const fetched: Post[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      max_results: String(PAGE_SIZE),
      'tweet.fields': 'created_at,public_metrics',
      exclude: 'retweets',
    });
    if (sinceId) params.set('since_id', sinceId);
    if (pageToken) params.set('pagination_token', pageToken);

    const data = await xGet(`/users/${userId}/tweets?${params}`, token);
    for (const t of (data?.data ?? []) as XTweet[]) fetched.push(toPost(t));
    pageToken = data?.meta?.next_token;
    if (!pageToken) break;
  }
  return fetched;
}

export async function getFeed(): Promise<FeedResponse> {
  const token = process.env.X_BEARER_TOKEN;
  const now = Date.now();

  if (token) {
    const fresh = now - cache.fetchedAt < REFRESH_MS;
    if (!fresh || !cache.backfilled) {
      try {
        if (!cache.backfilled) {
          cache.posts = (await fetchTimeline(token)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          cache.backfilled = true;
        } else {
          const newest = cache.posts[cache.posts.length - 1]?.id;
          const fresh = await fetchTimeline(token, newest);
          if (fresh.length) {
            const known = new Set(cache.posts.map((p) => p.id));
            cache.posts.push(...fresh.filter((p) => !known.has(p.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
          }
        }
        cache.fetchedAt = now;
      } catch {
        // API down or rate-limited: serve what we have, or fall through to sample.
      }
    }
    if (cache.posts.length) {
      return {
        source: 'live',
        username: USERNAME,
        displayName: DISPLAY_NAME,
        fetchedAt: new Date(cache.fetchedAt).toISOString(),
        postCount: cache.posts.length,
        posts: cache.posts,
      };
    }
  }

  return {
    source: 'sample',
    username: USERNAME,
    displayName: DISPLAY_NAME,
    fetchedAt: new Date(now).toISOString(),
    postCount: 0,
    posts: generateSamplePosts(),
    note: token
      ? 'The X API is unreachable right now — showing generated sample data.'
      : 'No X_BEARER_TOKEN configured — showing generated sample data.',
  };
}
