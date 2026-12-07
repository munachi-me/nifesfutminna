/**
 * Better Auth member sessions last seven days. Member administrators use the
 * same session plus an eight-hour admin-context cookie. The environment Super
 * Administrator uses a separate eight-hour session.
 */
export const SESSION_POLICY = {
  memberInactivityDays: 7,
  adminInactivityHours: 8,
} as const;

export function adminSessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_POLICY.adminInactivityHours * 3_600_000);
}

export function memberSessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_POLICY.memberInactivityDays * 86_400_000);
}

/** Sensitive admin actions require fresh authentication (spec 10.3). */
export const FRESH_AUTH_THRESHOLD_MINUTES = 15;
