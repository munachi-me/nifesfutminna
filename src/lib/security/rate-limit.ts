/**
 * Lightweight in-memory limiter for public/API endpoints. Single-instance
 * only; replace with a shared store before scaling horizontally.
 */
const buckets = new Map<string, number[]>();

export interface RateLimitInput {
  key: string;
  maxAttempts: number;
  windowMs: number;
  now?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export function checkRateLimit(input: RateLimitInput): RateLimitDecision {
  // E2E suites sign in repeatedly from one IP; never enable this in production.
  if (process.env.E2E_DISABLE_RATE_LIMIT === "1") {
    return { allowed: true, remaining: input.maxAttempts, retryAfterMs: 0 };
  }
  const now = input.now ?? Date.now();
  const recent = (buckets.get(input.key) ?? []).filter((timestamp) => now - timestamp < input.windowMs);
  if (recent.length >= input.maxAttempts) {
    const oldest = recent[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, input.windowMs - (now - oldest)),
    };
  }
  recent.push(now);
  buckets.set(input.key, recent);
  return { allowed: true, remaining: input.maxAttempts - recent.length, retryAfterMs: 0 };
}

export function rateLimitKey(...parts: (string | number | null | undefined)[]): string {
  return parts.filter((part) => part !== null && part !== undefined && part !== "").join(":");
}

export function resetRateLimit(key?: string): void {
  if (key) buckets.delete(key);
  else buckets.clear();
}
