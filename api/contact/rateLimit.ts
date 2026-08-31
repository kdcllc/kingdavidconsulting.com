/**
 * Rate limiting to reduce abuse.
 * In production, this should use a distributed cache (Redis) or persistent storage.
 * For now, we use an in-memory store with a simple cleanup.
 */

interface RateLimitEntry {
  count: number;
  firstRequestAt: number;
  lastRequestAt: number;
}

// In-memory store - would be replaced with Redis in production
const inMemoryStore = new Map<string, RateLimitEntry>();

const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX_REQUESTS = 5; // 5 requests per hour per IP

/**
 * Clean up old entries periodically to prevent unbounded memory growth
 */
const cleanupOldEntries = () => {
  const now = Date.now();
  for (const [key, entry] of inMemoryStore.entries()) {
    if (now - entry.lastRequestAt > RATE_LIMIT_WINDOW_MS * 2) {
      inMemoryStore.delete(key);
    }
  }
};

/**
 * Check if a request should be rate-limited
 * Returns { allowed: true } or { allowed: false, retryAfterSeconds: number }
 */
export const checkRateLimit = (sourceIp: string): { allowed: true } | { allowed: false; retryAfterSeconds: number } => {
  cleanupOldEntries();

  const now = Date.now();
  const key = `contact:${sourceIp}`;
  const entry = inMemoryStore.get(key);

  if (!entry) {
    // First request from this IP
    inMemoryStore.set(key, {
      count: 1,
      firstRequestAt: now,
      lastRequestAt: now,
    });
    return { allowed: true };
  }

  const windowStart = entry.firstRequestAt;
  const isWithinWindow = now - windowStart < RATE_LIMIT_WINDOW_MS;

  if (!isWithinWindow) {
    // Window has expired, reset the counter
    inMemoryStore.set(key, {
      count: 1,
      firstRequestAt: now,
      lastRequestAt: now,
    });
    return { allowed: true };
  }

  // Within the same window
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    const nextWindowStart = windowStart + RATE_LIMIT_WINDOW_MS;
    const retryAfterSeconds = Math.ceil((nextWindowStart - now) / 1000);
    return { allowed: false, retryAfterSeconds };
  }

  // Increment counter
  entry.count += 1;
  entry.lastRequestAt = now;
  return { allowed: true };
};

/**
 * For testing: clear all rate limit entries
 */
export const clearRateLimitStore = () => {
  inMemoryStore.clear();
};
