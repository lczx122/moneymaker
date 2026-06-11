import { Redis } from '@upstash/redis';
import { randomBytes } from 'node:crypto';

export interface KeyRecord {
  customerId: string;
  status: 'active' | 'revoked';
  createdAt: string;
}

const FREE_DAILY_LIMIT = Number(process.env.FREE_DAILY_LIMIT ?? 100);
const PRO_MONTHLY_LIMIT = Number(process.env.PRO_MONTHLY_LIMIT ?? 50000);

let redis: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  redis = url && token ? new Redis({ url, token }) : null;
  return redis;
}

export type Access =
  | { tier: 'pro' }
  | { tier: 'free' }
  | { tier: 'denied'; reason: string };

/**
 * Decide what this request may do. Without Redis configured ("demo mode")
 * everything works but only the master key unlocks pro features.
 */
export async function checkAccess(apiKey: string | null, ip: string): Promise<Access> {
  const master = process.env.OGSMITH_MASTER_KEY;
  if (apiKey && master && apiKey === master) return { tier: 'pro' };

  const db = getRedis();

  if (apiKey) {
    if (!db) return { tier: 'denied', reason: 'Unknown API key.' };
    const rec = await db.get<KeyRecord>(`key:${apiKey}`);
    if (!rec || rec.status !== 'active') {
      return { tier: 'denied', reason: 'Unknown or revoked API key.' };
    }
    const month = new Date().toISOString().slice(0, 7);
    const used = await db.incr(`usage:${apiKey}:${month}`);
    if (used === 1) await db.expire(`usage:${apiKey}:${month}`, 60 * 60 * 24 * 40);
    if (used > PRO_MONTHLY_LIMIT) {
      return { tier: 'denied', reason: 'Monthly fair-use limit reached.' };
    }
    return { tier: 'pro' };
  }

  // Anonymous: free tier, rate limited per IP per day when Redis is available.
  if (db) {
    const day = new Date().toISOString().slice(0, 10);
    const used = await db.incr(`ip:${ip}:${day}`);
    if (used === 1) await db.expire(`ip:${ip}:${day}`, 60 * 60 * 25);
    if (used > FREE_DAILY_LIMIT) {
      return { tier: 'denied', reason: 'Free daily limit reached. Get a key at the pricing page.' };
    }
  }
  return { tier: 'free' };
}

/** Create (or return the existing) API key for a Stripe customer. */
export async function provisionKey(customerId: string): Promise<string> {
  const db = getRedis();
  if (!db) throw new Error('Redis is not configured.');
  const existing = await db.get<string>(`customer:${customerId}`);
  if (existing) {
    // Reactivate in case it was revoked and they re-subscribed.
    const rec = await db.get<KeyRecord>(`key:${existing}`);
    if (rec && rec.status !== 'active') {
      await db.set(`key:${existing}`, { ...rec, status: 'active' satisfies KeyRecord['status'] });
    }
    return existing;
  }
  const key = `og_live_${randomBytes(18).toString('hex')}`;
  const rec: KeyRecord = { customerId, status: 'active', createdAt: new Date().toISOString() };
  await db.set(`key:${key}`, rec);
  await db.set(`customer:${customerId}`, key);
  return key;
}

/** Revoke the key belonging to a Stripe customer (subscription ended). */
export async function revokeKeyForCustomer(customerId: string): Promise<void> {
  const db = getRedis();
  if (!db) return;
  const key = await db.get<string>(`customer:${customerId}`);
  if (!key) return;
  const rec = await db.get<KeyRecord>(`key:${key}`);
  if (rec) await db.set(`key:${key}`, { ...rec, status: 'revoked' satisfies KeyRecord['status'] });
}
