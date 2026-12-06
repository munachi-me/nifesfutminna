type TagWithScope = {
  tag: { key: string; name: string };
  unit?: { name: string; headDesignation: string } | null;
  family?: { identity: { name: string } } | null;
};

export function displayUserTag(tag: TagWithScope): string {
  if (tag.unit) {
    return tag.tag.key === "UNIT_HEAD" ? tag.unit.headDesignation : `${tag.unit.name} · ${tag.tag.name}`;
  }
  if (tag.family) {
    return tag.tag.key === "FAMILY_HEAD"
      ? `${tag.family.identity.name} Family Head`
      : `${tag.family.identity.name} · ${tag.tag.name}`;
  }
  return tag.tag.name;
}
