export type LeadershipContactCandidate = {
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  position: { key: string; campusId: string };
  user: { name: string; phone: string | null; status: string };
};

export type PublicPresidentContact = {
  campusId: string;
  name: string;
  phone: string;
};

/**
 * Selects the current active campus President with a usable profile phone.
 * When a campus is supplied, only that campus's candidates are considered.
 */
export function selectPublicPresidentContact(
  candidates: LeadershipContactCandidate[],
  now = new Date(),
  campusId?: string,
): PublicPresidentContact | null {
  const current = candidates
    .filter(
      (candidate) =>
        candidate.position.key === "PRESIDENT" &&
        (campusId === undefined || candidate.position.campusId === campusId) &&
        candidate.user.status === "ACTIVE" &&
        Boolean(candidate.user.phone?.trim()) &&
        candidate.effectiveFrom <= now &&
        (candidate.effectiveUntil === null || candidate.effectiveUntil > now),
    )
    .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());

  const selected = current[0];
  if (!selected?.user.phone) return null;

  return {
    campusId: selected.position.campusId,
    name: selected.user.name,
    phone: selected.user.phone.trim(),
  };
}

export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
