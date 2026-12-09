export interface MemberPositionSource {
  leadershipAssignments?: Array<{
    position?: { key?: string; title?: string | null } | null;
  }> | null;
  unitMemberships?: Array<{
    role?: string | null;
    status?: string | null;
    positionTitle?: string | null;
    unit?: { name?: string | null; headDesignation?: string | null } | null;
  }> | null;
  familyMemberships?: Array<{
    role?: string | null;
    status?: string | null;
    positionTitle?: string | null;
    family?: {
      academicLevel?: string | null;
      identity?: { name?: string | null } | null;
    } | null;
  }> | null;
  familyHeadTerms?: Array<{
    family?: {
      academicLevel?: string | null;
      identity?: { name?: string | null } | null;
    } | null;
  }> | null;
}

export const LEADERSHIP_CLASSIFICATION = {
  CAMPUS_EXCO: "Campus Exco",
  UNIT_HEAD: "Unit Head",
  UNIT_EXCO: "Unit Exco",
  LEVEL_CORD: "Level Cord",
  FAMILY_EXCO: "Family Exco",
} as const;

export type LeadershipClassification =
  (typeof LEADERSHIP_CLASSIFICATION)[keyof typeof LEADERSHIP_CLASSIFICATION];

/** Current organizational positions from authoritative assignment records. */
export function memberPositions(member: MemberPositionSource): string[] {
  const positions: string[] = [];

  for (const assignment of member.leadershipAssignments ?? []) {
    if (assignment.position?.title) positions.push(assignment.position.title);
  }

  for (const membership of member.unitMemberships ?? []) {
    if (membership.status !== "ACTIVE" || !membership.unit) continue;
    if (membership.role === "HEAD" && membership.unit.headDesignation) {
      positions.push(membership.unit.headDesignation);
    } else if (membership.role === "EXECUTIVE") {
      positions.push(
        membership.positionTitle?.trim() ||
          (membership.unit.name ? `${membership.unit.name} Executive` : "Unit Executive"),
      );
    }
  }

  for (const membership of member.familyMemberships ?? []) {
    if (membership.status !== "ACTIVE" || membership.role !== "EXECUTIVE") continue;
    positions.push(
      membership.positionTitle?.trim() ||
        (membership.family?.identity?.name
          ? `${membership.family.identity.name} Family Executive`
          : "Family Executive"),
    );
  }

  for (const term of member.familyHeadTerms ?? []) {
    const family = term.family;
    if (!family) continue;
    positions.push(family.academicLevel ? `${family.academicLevel}L Cord` : "Level Cord");
    if (family.academicLevel === "500") positions.push("FYB Cord");
  }

  return [...new Set(positions.filter(Boolean))];
}

export function primaryPosition(member: MemberPositionSource): string | null {
  return memberPositions(member)[0] ?? null;
}

/**
 * Leadership classification is derived from the appointment record, never
 * from profile tags. A Unit Head is both a Unit Head and a Campus Main House
 * Exco; the 500L Family Head is both a Level Cord and a Campus Exco (FYB Cord).
 */
export function memberClassifications(member: MemberPositionSource): LeadershipClassification[] {
  const classifications = new Set<LeadershipClassification>();
  const hasCampusPosition = (member.leadershipAssignments ?? []).some((assignment) =>
    Boolean(assignment.position?.key),
  );
  const activeUnitMemberships = (member.unitMemberships ?? []).filter(
    (membership) => membership.status === "ACTIVE",
  );
  const activeFamilyMemberships = (member.familyMemberships ?? []).filter(
    (membership) => membership.status === "ACTIVE",
  );
  const activeFamilyHeads = member.familyHeadTerms ?? [];

  if (
    hasCampusPosition ||
    activeUnitMemberships.some((membership) => membership.role === "HEAD") ||
    activeFamilyHeads.some((term) => term.family?.academicLevel === "500")
  ) {
    classifications.add(LEADERSHIP_CLASSIFICATION.CAMPUS_EXCO);
  }
  if (activeUnitMemberships.some((membership) => membership.role === "HEAD")) {
    classifications.add(LEADERSHIP_CLASSIFICATION.UNIT_HEAD);
  }
  if (activeUnitMemberships.some((membership) => membership.role === "EXECUTIVE")) {
    classifications.add(LEADERSHIP_CLASSIFICATION.UNIT_EXCO);
  }
  if (
    activeFamilyHeads.length > 0 ||
    activeFamilyMemberships.some((membership) => membership.role === "HEAD")
  ) {
    classifications.add(LEADERSHIP_CLASSIFICATION.LEVEL_CORD);
  }
  if (activeFamilyMemberships.some((membership) => membership.role === "EXECUTIVE")) {
    classifications.add(LEADERSHIP_CLASSIFICATION.FAMILY_EXCO);
  }

  return [...classifications];
}

/**
 * Main House Executive Council membership: a current campus leadership
 * position, an active unit head, or the 500L family head who doubles as FYB Cord.
 * Other unit/family executives are not Main House executives.
 */
export function isMainHouseExecutive(member: MemberPositionSource): boolean {
  if ((member.leadershipAssignments ?? []).some((assignment) => Boolean(assignment.position?.key))) return true;
  if ((member.unitMemberships ?? []).some((membership) => membership.status === "ACTIVE" && membership.role === "HEAD")) return true;
  return (member.familyHeadTerms ?? []).some((term) => term.family?.academicLevel === "500");
}
