const CAMPUS_SUFFIX = /\s+campus$/i;

/** User-facing campus abbreviation. Database names and keys are never changed. */
export function campusShortName(value?: string | null): string | null {
  if (!value) return null;
  const cleaned = value.trim().replace(CAMPUS_SUFFIX, "").trim();
  if (!cleaned) return null;
  if (/^gk$/i.test(cleaned) || /gidan\s*kwano/i.test(cleaned)) return "GK";
  if (/^bosso$/i.test(cleaned)) return "BOSSO";
  return cleaned;
}

export function campusShortLabel(campus?: { key?: string | null; name?: string | null } | null): string | null {
  return campusShortName(campus?.key ?? campus?.name ?? null);
}
