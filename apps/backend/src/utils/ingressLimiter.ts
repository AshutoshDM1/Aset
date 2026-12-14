import { getRedisClient } from './redis';

const DEFAULT_FREE_MONTHLY_LIMIT = 50_000;
const MONTH_TTL_SECONDS = 35 * 24 * 60 * 60; // 35 days

export interface IngressStatus {
  allowed: boolean;
  used: number;
  limit: number | null;
  unlimited: boolean;
}

export function getFreeMonthlyIngressLimit(): number {
  const parsed = Number(process.env.FREE_MONTHLY_INGRESS_LIMIT);
  return Number.isFinite(parsed) && parsed > 0
    ? Math.floor(parsed)
    : DEFAULT_FREE_MONTHLY_LIMIT;
}

function getMonthlyIngressKey(userId: string): string {
  const now = new Date();
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return `ingress:${userId}:${month}`;
}

/**
 * Tracks and enforces monthly API ingress for Free-plan users via Redis.
 * Paid plans ('pro', 'business') have unlimited API ingress.
 */
export async function checkAndTrackIngress(
  userId: string,
  plan: string,
): Promise<IngressStatus> {
  if (plan !== 'free' && plan !== 'self-hosted') {
    return { allowed: true, used: 0, limit: null, unlimited: true };
  }

  const limit = getFreeMonthlyIngressLimit();
  const key = getMonthlyIngressKey(userId);

  try {
    const redis = getRedisClient();
    const used = await redis.incr(key);
    if (used === 1) {
      await redis.expire(key, MONTH_TTL_SECONDS);
    }
    return {
      allowed: used <= limit,
      used,
      limit,
      unlimited: false,
    };
  } catch (err) {
    console.warn('[IngressLimiter] Redis unavailable, failing open:', err);
    return { allowed: true, used: 0, limit, unlimited: false };
  }
}

/**
 * Reads current monthly API ingress usage without incrementing the counter.
 */
export async function getIngressUsage(
  userId: string,
  plan: string,
): Promise<IngressStatus> {
  if (plan !== 'free' && plan !== 'self-hosted') {
    return { allowed: true, used: 0, limit: null, unlimited: true };
  }

  const limit = getFreeMonthlyIngressLimit();
  const key = getMonthlyIngressKey(userId);

  try {
    const redis = getRedisClient();
    const raw = await redis.get(key);
    const used = raw ? Number(raw) || 0 : 0;
    return {
      allowed: used <= limit,
      used,
      limit,
      unlimited: false,
    };
  } catch (err) {
    console.warn('[IngressLimiter] Redis unavailable on read:', err);
    return { allowed: true, used: 0, limit, unlimited: false };
  }
}
