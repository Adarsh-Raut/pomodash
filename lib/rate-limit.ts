// Best-effort sliding-window rate limiter.
//
// State lives in the memory of one server instance, so on serverless it limits
// bursts per warm instance rather than globally. That is enough to stop a
// runaway client or a trivial abuse loop; swap the body for Upstash/Redis if
// you ever need a hard global limit. The call sites will not change.

export class RateLimitError extends Error {
  constructor(message = "Too many requests. Please wait a moment and try again.") {
    super(message);
    this.name = "RateLimitError";
  }
}

const hits = new Map<string, number[]>();
const MAX_KEYS = 10_000;

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now(),
): void {
  const cutoff = now - windowMs;
  const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);

  if (recent.length >= limit) {
    hits.set(key, recent);
    throw new RateLimitError();
  }

  recent.push(now);
  hits.set(key, recent);

  if (hits.size > MAX_KEYS) {
    for (const [k, v] of hits) {
      if (v[v.length - 1] <= cutoff) hits.delete(k);
    }
  }
}

/** For tests. */
export function resetRateLimits() {
  hits.clear();
}

// Per-user write budgets (requests per minute).
export const LIMITS = {
  sessionWrite: { limit: 20, windowMs: 60_000 },
  taskCreate: { limit: 30, windowMs: 60_000 },
  taskMutate: { limit: 60, windowMs: 60_000 },
  settingsWrite: { limit: 20, windowMs: 60_000 },
} as const;

export function limitUser(userId: string, name: keyof typeof LIMITS) {
  const { limit, windowMs } = LIMITS[name];
  rateLimit(`${name}:${userId}`, limit, windowMs);
}
