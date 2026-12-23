import IORedis from "ioredis";

const redisClient = process.env.REDIS_URL
  ? new IORedis(process.env.REDIS_URL, { maxRetriesPerRequest: 2 })
  : null;

const memoryFallback = new Map<string, { value: string; expiresAt: number }>();

export async function getOrSetCache<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<T> {
  if (redisClient) {
    try {
      const hit = await redisClient.get(key);
      if (hit) return JSON.parse(hit) as T;
      const fresh = await loader();
      await redisClient.set(key, JSON.stringify(fresh), "EX", ttlSeconds);
      return fresh;
    } catch {
      // Fall through to loader on transient Redis error
    }
  } else {
    const now = Date.now();
    const hit = memoryFallback.get(key);
    if (hit && hit.expiresAt > now) {
      return JSON.parse(hit.value) as T;
    }
    const fresh = await loader();
    memoryFallback.set(key, {
      value: JSON.stringify(fresh),
      expiresAt: now + ttlSeconds * 1000,
    });
    return fresh;
  }

  return loader();
}

export async function invalidateCacheKey(key: string): Promise<void> {
  memoryFallback.delete(key);
  if (redisClient) {
    await redisClient.del(key).catch(() => {});
  }
}
