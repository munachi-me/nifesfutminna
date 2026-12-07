export type FilterParams = Record<string, string | undefined>;

/** Builds a URL while preserving unrelated filter values. */
export function filterHref(basePath: string, params: FilterParams, overrides: FilterParams = {}): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, ...overrides })) {
    if (value !== undefined && value !== "") next.set(key, value);
  }
  const query = next.toString();
  return query ? `${basePath}?${query}` : basePath;
}
