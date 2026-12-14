import 'dotenv/config';
import Redis from 'ioredis';

let redisClient: Redis | null = null;

/**
 * Returns the shared lazy-initialized Redis client.
 */
export function getRedisClient(): Redis {
  if (!redisClient) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    const redisTls = redisUrl.startsWith('rediss://')
      ? { rejectUnauthorized: false }
      : undefined;

    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: null,
      tls: redisTls,
    });
    redisClient.on('error', (err) => {
      console.error('[Redis] Connection error:', err);
    });
    redisClient.on('connect', () => {
      console.log(
        '[Redis] Connected successfully to:',
        redisUrl.replace(/:([^@]+)@/, ':***@'),
      );
    });
  }
  return redisClient;
}
