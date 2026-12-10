import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";

/**
 * Bulk table checkboxes carry `CAMPUS_KEY:recordId`. Grouping by campus keeps
 * every write inside the database that owns the record.
 */
export function groupCampusRecordValues(values: Iterable<string>): Map<CampusKey, string[]> {
  const grouped = new Map<CampusKey, string[]>();
  for (const raw of values) {
    const [rawKey, ...rest] = String(raw).split(":");
    const key = normalizeCampusKey(rawKey);
    const id = rest.join(":");
    if (!key || !id) continue;
    const existing = grouped.get(key) ?? [];
    if (!existing.includes(id)) existing.push(id);
    grouped.set(key, existing);
  }
  return grouped;
}
