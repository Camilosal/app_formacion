import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://redis_app:6379';
export const REDIS_KEY_PREFIX = process.env.REDIS_KEY_PREFIX || 'frm:';
const PREFIX = REDIS_KEY_PREFIX;

let client: Redis | null = null;
let connectionFailed = false;

export function getRedis(): Redis | null {
  if (connectionFailed) return null;
  if (!client) {
    try {
      client = new Redis(REDIS_URL, {
        maxRetriesPerRequest: 2,
        retryStrategy(times) {
          if (times > 5) {
            connectionFailed = true;
            return null;
          }
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });
      client.on('error', () => {
        // Degradación silenciosa si Redis no está disponible
      });
    } catch {
      connectionFailed = true;
      return null;
    }
  }
  return client;
}

export async function pingRedis(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  try {
    const res = await redis.ping();
    return res === 'PONG';
  } catch {
    return false;
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get(`${PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.set(`${PREFIX}${key}`, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // ignore cache write failure
  }
}

export async function cacheInvalidatePattern(pattern: string): Promise<number> {
  const redis = getRedis();
  if (!redis) return 0;
  let deleted = 0;
  try {
    const stream = redis.scanStream({ match: `${PREFIX}${pattern}`, count: 100 });
    for await (const keys of stream) {
      if (Array.isArray(keys) && keys.length > 0) {
        deleted += await redis.del(...keys);
      }
    }
  } catch {
    // ignore scan errors
  }
  return deleted;
}
