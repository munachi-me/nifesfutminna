/** Canonical campus order: GK (Gidan Kwano), then Bosso. */
export const CAMPUS_ORDER = ["GK", "BOSSO"] as const;
export type CampusKey = (typeof CAMPUS_ORDER)[number];

export function campusRank(key: string): number {
  const index = CAMPUS_ORDER.indexOf(key.toUpperCase() as CampusKey);
  return index === -1 ? CAMPUS_ORDER.length : index;
}

export function compareCampuses(a: { key: string; name?: string }, b: { key: string; name?: string }): number {
  return campusRank(a.key) - campusRank(b.key) || (a.name ?? "").localeCompare(b.name ?? "");
}
