type TagWithScope = {
  tag: { key: string; name: string };
  campus?: { key: string } | null;
  unit?: { name: string; headDesignation: string } | null;
  family?: { academicLevel?: string; identity: { name: string } } | null;
};

/**
 * Resolves the approved, compact designation label. Campus-scoped tags append
 * the GK/BOSSO abbreviation; unit and family tags use their scoped name.
 */
export function displayUserTag(tag: TagWithScope): string {
  const campus = tag.campus?.key ? ` ${tag.campus.key}` : "";

  if (tag.unit) {
    if (tag.tag.key === "UNIT_HEAD") return `${tag.unit.headDesignation}${campus}`;
    if (tag.tag.key === "UNIT_EXECUTIVE") return `${tag.unit.name} Unit Exco${campus}`;
  }

  if (tag.family) {
    if (tag.tag.key === "FAMILY_HEAD") return `${tag.family.identity.name} Family LC${campus}`;
    if (tag.tag.key === "FAMILY_EXECUTIVE") return `${tag.family.identity.name} Family Exco${campus}`;
    if (tag.tag.key === "FYB_CORD") return `FYB Cord${campus}`;
  }

  return `${tag.tag.name}${campus}`;
}
