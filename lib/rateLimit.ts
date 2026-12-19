export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket {
  timestamps: number[];
}

/**
 * Lightweight single-instance sliding-window rate limiter.
 * Note: In-memory state is per Node.js process and does NOT provide
 * distributed multi-instance rate limiting in horizontally scaled deployments.
 */
export class InMemoryRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(options: {
    maxRequests: number;
    windowMs: number;
    maxKeys?: number;
  }) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.maxKeys = options.maxKeys ?? 2000;
  }

  check(key: string, nowMs = Date.now()): RateLimitResult {
    const cutoff = nowMs - this.windowMs;
    const existing = this.buckets.get(key);
    const active = existing
      ? existing.timestamps.filter((ts) => ts > cutoff)
      : [];

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? nowMs;
      const retryAfterMs = Math.max(1000, this.windowMs - (nowMs - oldest));
      this.buckets.set(key, { timestamps: active });
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
      };
    }

    active.push(nowMs);
    this.buckets.set(key, { timestamps: active });

    // Bound memory growth by evicting stale or oldest buckets
    if (this.buckets.size > this.maxKeys) {
      for (const [k, b] of this.buckets.entries()) {
        const fresh = b.timestamps.filter((ts) => ts > cutoff);
        if (fresh.length === 0) {
          this.buckets.delete(k);
        }
        if (this.buckets.size <= this.maxKeys) break;
      }
      if (this.buckets.size > this.maxKeys) {
        const firstKey = this.buckets.keys().next().value;
        if (firstKey !== undefined) {
          this.buckets.delete(firstKey);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "local";
}

// Per-route process-local limiters
export const stressTestLimiter = new InMemoryRateLimiter({
  maxRequests: 30,
  windowMs: 60_000,
});

export const parseScenarioLimiter = new InMemoryRateLimiter({
  maxRequests: 20,
  windowMs: 60_000,
});

/**
 * Distributed-ready rate-limit hook:
 * Uses Upstash Redis REST API (fixed-window INCR + EXPIRE) when both
 * UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are configured.
 * Gracefully falls back to the in-memory sliding-window limiter otherwise.
 */
export async function checkDistributedRateLimit(options: {
  routeKey: string;
  ip: string;
  fallbackLimiter: InMemoryRateLimiter;
  maxRequests: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token) {
    try {
      const windowBucket = Math.floor(Date.now() / (options.windowSeconds * 1000));
      const key = `rv:rl:${options.routeKey}:${options.ip}:${windowBucket}`;
      const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", key],
          ["EXPIRE", key, options.windowSeconds],
        ]),
        signal: AbortSignal.timeout(1500),
      });

      if (res.ok) {
        const data = (await res.json()) as Array<{ result?: number }>;
        const count = Number(data[0]?.result ?? 0);
        if (Number.isFinite(count) && count > 0) {
          if (count > options.maxRequests) {
            const elapsedSec =
              Math.floor(Date.now() / 1000) % options.windowSeconds;
            return {
              allowed: false,
              remaining: 0,
              retryAfterSeconds: Math.max(1, options.windowSeconds - elapsedSec),
            };
          }
          return {
            allowed: true,
            remaining: Math.max(0, options.maxRequests - count),
            retryAfterSeconds: 0,
          };
        }
      }
    } catch {
      // Fall through cleanly to local in-memory limiter if Upstash is unreachable
    }
  }

  return options.fallbackLimiter.check(options.ip);
}
