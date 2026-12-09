/**
 * Semantic status treatments. Text is always rendered alongside the colour so
 * status is never communicated by colour alone.
 */
export const STATUS_TONES = {
  positive: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30",
  pending: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30",
  negative: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30",
  informational: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30",
  neutral: "bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:ring-slate-500/30",
  attention: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200 dark:bg-fuchsia-500/10 dark:text-fuchsia-300 dark:ring-fuchsia-500/30",
  revoked: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30",
} as const;

export type StatusTone = keyof typeof STATUS_TONES;

export const STATUS_TONE_BY_VALUE: Record<string, StatusTone> = {
  // Successful / approved / delivered / active
  ACTIVE: "positive",
  APPROVED: "positive",
  DELIVERED: "positive",
  ANSWERED: "positive",
  RESOLVED: "positive",
  OPEN: "positive",
  REGISTERED: "positive",
  SUCCEEDED: "positive",
  PRESENT: "positive",
  // Pending / processing / awaiting action
  PENDING: "pending",
  SUBMITTED: "pending",
  UNDER_REVIEW: "pending",
  PROCESSING: "pending",
  QUEUED: "pending",
  RETRYING: "pending",
  SENDING: "pending",
  IN_PROGRESS: "pending",
  ONGOING: "pending",
  SCHEDULED: "informational",
  // Failed / rejected / declined / cancelled
  FAILED: "negative",
  REJECTED: "negative",
  DECLINED: "negative",
  CANCELLED: "negative",
  SUSPENDED: "negative",
  // Informational / sent / published
  SENT: "informational",
  PUBLISHED: "informational",
  RECEIVED: "informational",
  NEW: "informational",
  // Read / completed / archived / inactive
  READ: "neutral",
  COMPLETED: "neutral",
  ARCHIVED: "neutral",
  CLOSED: "neutral",
  EXPIRED: "neutral",
  WITHDRAWN: "neutral",
  DRAFT: "neutral",
  INACTIVE: "neutral",
  DEACTIVATED: "neutral",
  GRADUATED: "neutral",
  SKIPPED: "neutral",
  REMOVED: "neutral",
  // Unread / requires attention
  UNREAD: "attention",
  // Revoked
  REVOKED: "revoked",
  // Prayer workflow
  IN_PRAYER: "informational",
};

export function statusTone(status: string): StatusTone {
  return STATUS_TONE_BY_VALUE[status.toUpperCase()] ?? "neutral";
}

export function statusToneClass(status: string): string {
  return STATUS_TONES[statusTone(status)];
}

export function statusLabel(status: string): string {
  return status.toUpperCase().replaceAll("_", " ").toLowerCase();
}
