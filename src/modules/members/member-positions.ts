export interface MemberPositionSource {
  leadershipAssignments?: Array<{
    position?: { key?: string; title?: string | null } | null;
  }> | null;
  unitMemberships?: Array<{
    role?: string | null;
    status?: string | null;
    unit?: { name?: string | null; headDesignation?: string | null } | null;
  }> | null;
  familyHeadTerms?: Array<{
    family?: {
      academicLevel?: string | null;
      identity?: { name?: string | null } | null;
    } | null;
  }> | null;
}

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
    } else if (membership.role === "EXECUTIVE" && membership.unit.name) {
      positions.push(`${membership.unit.name} Executive`);
    }
  }

  for (const term of member.familyHeadTerms ?? []) {
    const family = term.family;
    if (!family) continue;
    const familyName = family.identity?.name;
    positions.push(familyName ? `${familyName} Family Head` : "Family Head");
    if (family.academicLevel === "500") positions.push("FYB Cord");
  }

  return [...new Set(positions.filter(Boolean))];
}

export function primaryPosition(member: MemberPositionSource): string | null {
  return memberPositions(member)[0] ?? null;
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
