/**
 * Login rate limiting (spec 10.3): progressive delay, no aggressive
 * permanent lockout. In-memory sliding window; swap for Redis/DB store in
 * multi-instance production (documented in docs/SECURITY_AND_PRIVACY.md).
 */
const attempts = new Map<string, number[]>();

export const MAX_ATTEMPTS = 5;
export const WINDOW_MS = 15 * 60_000;

export interface RateLimitResult {
  allowed: boolean;
  delayMs: number;
  remaining: number;
}

export function checkLoginRateLimit(key: string, now: number = Date.now()): RateLimitResult {
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    // progressive delay: 30s per excess attempt
    const delayMs = Math.min((recent.length - MAX_ATTEMPTS + 1) * 30_000, 15 * 60_000);
    return { allowed: false, delayMs, remaining: 0 };
  }
  return { allowed: true, delayMs: 0, remaining: MAX_ATTEMPTS - recent.length };
}

export function recordFailedLogin(key: string, now: number = Date.now()): void {
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attempts.set(key, recent);
}

export function clearLoginAttempts(key: string): void {
  attempts.delete(key);
}
