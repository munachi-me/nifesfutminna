type TagWithScope = {
  tag: { key: string; name: string };
  unit?: { name: string; headDesignation: string } | null;
  family?: { academicLevel?: string; identity: { name: string } } | null;
};

export function displayUserTag(tag: TagWithScope): string {
  if (tag.unit) {
    return tag.tag.key === "UNIT_HEAD" ? tag.unit.headDesignation : `${tag.unit.name} · ${tag.tag.name}`;
  }
  if (tag.family) {
    if (tag.tag.key === "FAMILY_HEAD") return `${tag.family.identity.name} Forum Head`;
    if (tag.tag.key === "LEVEL_CORD") {
      return tag.family.academicLevel ? `${tag.family.academicLevel}L Cord` : "Level Cord";
    }
    return `${tag.family.identity.name} · ${tag.tag.name}`;
  }
  return tag.tag.name;
}
