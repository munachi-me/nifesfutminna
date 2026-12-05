/**
 * Session policy per spec 10.3: members 30 days inactivity, admins 12 hours.
 * Better Auth owns cookie/session mechanics; this module defines policy
 * constants and the admin-session narrowing used by middleware/server helpers.
 */
export const SESSION_POLICY = {
  memberInactivityDays: 30,
  adminInactivityHours: 12,
} as const;

export function adminSessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_POLICY.adminInactivityHours * 3_600_000);
}

export function memberSessionExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + SESSION_POLICY.memberInactivityDays * 86_400_000);
}

/** Sensitive admin actions require fresh authentication (spec 10.3). */
export const FRESH_AUTH_THRESHOLD_MINUTES = 15;
