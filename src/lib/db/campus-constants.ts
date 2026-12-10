export const CAMPUS_KEYS = ["GK", "BOSSO"] as const;
export type CampusKey = (typeof CAMPUS_KEYS)[number];

export const ACTIVE_CAMPUS_COOKIE = "nifes_active_campus";
export const CAMPUS_ROUTE_HEADER = "x-nifes-campus";
export const CAMPUS_TOKEN_HEADER = "x-nifes-campus-token";
export const CAMPUS_CONTEXT_HEADER = "x-nifes-campus-context";

export function normalizeCampusKey(value: string | null | undefined): CampusKey | null {
  const normalized = value?.trim().toUpperCase();
  return normalized === "GK" || normalized === "BOSSO" ? normalized : null;
}
