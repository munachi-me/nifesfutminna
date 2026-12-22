import {
  EXECUTIVE_CATEGORY_PRIORITY,
  isAssistantCordCategory,
} from "@/modules/positions/position.types";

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
  executiveAssignments?: Array<{
    category?: string | null;
    title?: string | null;
    status?: string | null;
  }> | null;
}

export const LEADERSHIP_CLASSIFICATION = {
  MAIN_HOUSE: "Main House",
  UNIT_HEAD: "Unit Cord",
  UNIT_EXCO: "Unit Exco",
  ASSISTANT_CORD: "Assistant Cord",
  FAMILY_LC: "Family LC",
  FAMILY_EXCO: "Family Exco",
} as const;

export type LeadershipClassification =
  (typeof LEADERSHIP_CLASSIFICATION)[keyof typeof LEADERSHIP_CLASSIFICATION];

/** Current organizational positions from authoritative assignment records. */
export function memberPositions(member: MemberPositionSource): string[] {
  const entries: Array<{ label: string; priority: number; order: number }> = [];
  let order = 0;
  const campus = member.campus?.key ? ` ${member.campus.key}` : "";
  const push = (label: string, priority: number) => {
    if (label) entries.push({ label, priority, order: order++ });
  };

  for (const assignment of member.leadershipAssignments ?? []) {
    if (assignment.position?.title) push(`${assignment.position.title}${campus}`, EXECUTIVE_CATEGORY_PRIORITY.MAIN_HOUSE);
  }

  for (const membership of member.unitMemberships ?? []) {
    if (membership.status !== "ACTIVE" || !membership.unit) continue;
    if (membership.role === "HEAD" && membership.unit.headDesignation) {
      push(`${membership.unit.headDesignation}${campus}`, EXECUTIVE_CATEGORY_PRIORITY.UNIT_HEAD);
    } else if (membership.role === "EXECUTIVE") {
      push(
        membership.positionTitle?.trim() ||
          (membership.unit.name ? `${membership.unit.name} Unit Exco${campus}` : `Unit Exco${campus}`),
        EXECUTIVE_CATEGORY_PRIORITY.UNIT_EXCO,
      );
    }
  }

  for (const assignment of member.executiveAssignments ?? []) {
    if (!isAssistantCordCategory(assignment.category ?? "")) continue;
    if (assignment.status && assignment.status !== "ACTIVE") continue;
    if (assignment.title) push(`${assignment.title}${campus}`, EXECUTIVE_CATEGORY_PRIORITY.ASSISTANT_BROTHERS_CORD);
  }

  for (const membership of member.familyMemberships ?? []) {
    if (membership.status !== "ACTIVE" || membership.role !== "EXECUTIVE") continue;
    push(
      membership.positionTitle?.trim() ||
        (membership.family?.identity?.name
          ? `${membership.family.identity.name} Family Exco${campus}`
          : `Family Exco${campus}`),
      EXECUTIVE_CATEGORY_PRIORITY.FORUM_EXCO,
    );
  }

  for (const term of member.familyHeadTerms ?? []) {
    const family = term.family;
    if (!family) continue;
    push(
      family.identity?.name ? `${family.identity.name} Family LC${campus}` : `Family LC${campus}`,
      EXECUTIVE_CATEGORY_PRIORITY.FORUM_HEAD,
    );
    if (family.academicLevel === "500") {
      // FYB Cord is the same person and same family-head record.
      push(`FYB Cord${campus}`, EXECUTIVE_CATEGORY_PRIORITY.FORUM_HEAD + 1);
    }
  }

  return [...new Set(
    entries
      .sort((left, right) => left.priority - right.priority || left.order - right.order)
      .map((entry) => entry.label)
      .filter(Boolean),
  )];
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
    (member.executiveAssignments ?? []).some(
      (assignment) => isAssistantCordCategory(assignment.category ?? "") && assignment.status !== "ENDED",
    )
  ) {
    classifications.add(LEADERSHIP_CLASSIFICATION.ASSISTANT_CORD);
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
