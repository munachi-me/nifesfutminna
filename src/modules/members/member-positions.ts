export interface MemberPositionSource {
  campus?: { key?: string | null } | null;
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
  MAIN_HOUSE: "Main House",
  UNIT_HEAD: "Unit Cord",
  UNIT_EXCO: "Unit Exco",
  FAMILY_LC: "Family LC",
  FAMILY_EXCO: "Family Exco",
} as const;

export type LeadershipClassification =
  (typeof LEADERSHIP_CLASSIFICATION)[keyof typeof LEADERSHIP_CLASSIFICATION];

/** Current organizational positions from authoritative assignment records. */
export function memberPositions(member: MemberPositionSource): string[] {
  const positions: string[] = [];
  const campus = member.campus?.key ? ` ${member.campus.key}` : "";

  for (const assignment of member.leadershipAssignments ?? []) {
    if (assignment.position?.title) positions.push(`${assignment.position.title}${campus}`);
  }

  for (const membership of member.unitMemberships ?? []) {
    if (membership.status !== "ACTIVE" || !membership.unit) continue;
    if (membership.role === "HEAD" && membership.unit.headDesignation) {
      positions.push(`${membership.unit.headDesignation}${campus}`);
    } else if (membership.role === "EXECUTIVE") {
      positions.push(
        membership.positionTitle?.trim() ||
          (membership.unit.name ? `${membership.unit.name} Unit Exco${campus}` : `Unit Exco${campus}`),
      );
    }
  }

  for (const membership of member.familyMemberships ?? []) {
    if (membership.status !== "ACTIVE" || membership.role !== "EXECUTIVE") continue;
    positions.push(
      membership.positionTitle?.trim() ||
        (membership.family?.identity?.name
          ? `${membership.family.identity.name} Family Exco${campus}`
          : `Family Exco${campus}`),
    );
  }

  for (const term of member.familyHeadTerms ?? []) {
    const family = term.family;
    if (!family) continue;
    positions.push(family.identity?.name ? `${family.identity.name} Family LC${campus}` : `Family LC${campus}`);
    if (family.academicLevel === "500") positions.push(`FYB Cord${campus}`);
  }

  return [...new Set(positions.filter(Boolean))];
}

export function primaryPosition(member: MemberPositionSource): string | null {
  return memberPositions(member)[0] ?? null;
}

/**
 * Leadership classification is derived from the appointment record, never
 * from profile tags. A Unit Head is both a Unit Head and a Campus Main House
 * Exco; the 500L Family Head is both a Family LC and the FYB Cord.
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
    classifications.add(LEADERSHIP_CLASSIFICATION.MAIN_HOUSE);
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
    classifications.add(LEADERSHIP_CLASSIFICATION.FAMILY_LC);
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
