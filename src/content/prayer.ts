export const PRAYER_CATEGORIES = [
  { value: "PERSONAL", label: "Personal" },
  { value: "FAMILY", label: "Family" },
  { value: "ACADEMIC", label: "Academic" },
  { value: "SPIRITUAL_GROWTH", label: "Spiritual growth" },
  { value: "HEALTH", label: "Health" },
  { value: "THANKSGIVING", label: "Thanksgiving" },
  { value: "OTHER", label: "Other" },
] as const;

export const PRAYER_STATUSES = ["NEW", "RECEIVED", "IN_PRAYER", "ANSWERED", "ARCHIVED"] as const;

export type PrayerCategory = (typeof PRAYER_CATEGORIES)[number]["value"];
export type PrayerStatus = (typeof PRAYER_STATUSES)[number];
