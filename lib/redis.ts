import Redis from "ioredis"

const REDIS_URL = process.env.REDIS_URL ?? ""

let redis: Redis | null = null

function getRedisClient(): Redis | null {
  if (!REDIS_URL) {
    console.warn("[redis] REDIS_URL not set – caching disabled.")
    return null
  }

  if (!redis) {
    redis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 2,
      connectTimeout: 5000,
      tls: REDIS_URL.startsWith("rediss://") ? { rejectUnauthorized: false } : undefined,
      lazyConnect: true,
    })

    redis.on("error", (err) => {
      console.error("[redis] connection error", err.message)
    })

    redis.connect().catch((err) => {
      console.error("[redis] initial connect failed", err.message)
    })
  }

  return redis
}

const CACHE_TTL_SECONDS = 60 * 30 // 30 minutes

export async function getCachedResult<T>(key: string): Promise<T | null> {
  const client = getRedisClient()
  if (!client) return null

  try {
    const raw = await client.get(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch (err) {
    console.error("[redis] get error", err)
    return null
  }
}

export async function setCachedResult<T>(key: string, value: T, ttlSeconds = CACHE_TTL_SECONDS): Promise<void> {
  const client = getRedisClient()
  if (!client) return

  try {
    await client.set(key, JSON.stringify(value), "EX", ttlSeconds)
  } catch (err) {
    console.error("[redis] set error", err)
  }
}

export async function deleteCachedResult(key: string): Promise<void> {
  const client = getRedisClient()
  if (!client) return

  try {
    await client.del(key)
  } catch (err) {
    console.error("[redis] del error", err)
  }
}

export async function flushPlaylistCache(): Promise<number> {
  const client = getRedisClient()
  if (!client) return 0

  try {
    const keys = await client.keys("playlist:*")
    if (keys.length > 0) {
      await client.del(...keys)
    }
    return keys.length
  } catch (err) {
    console.error("[redis] flush error", err)
    return 0
  }
}
