/**
 * Designations are identification only. They never grant permissions.
 * The FYB Cord is not a separate appointment: the active head of the 500L
 * family holds FAMILY_HEAD and FYB_CORD on the same person.
 */
export const DESIGNATION = {
  PRESIDENT: "PRESIDENT",
  VICE_PRESIDENT: "VICE_PRESIDENT",
  GENERAL_SECRETARY: "GENERAL_SECRETARY",
  ASSISTANT_GENERAL_SECRETARY: "ASSISTANT_GENERAL_SECRETARY",
  FINANCIAL_SECRETARY: "FINANCIAL_SECRETARY",
  TREASURER: "TREASURER",
  SISTER_WELFARE_CORD: "SISTER_WELFARE_CORD",
  BROTHERS_CORD: "BROTHERS_CORD",
  ASSISTANT_BROTHERS_CORD: "ASSISTANT_BROTHERS_CORD",
  ASSISTANT_SISTERS_CORD: "ASSISTANT_SISTERS_CORD",
  FYB_CORD: "FYB_CORD",
  UNIT_HEAD: "UNIT_HEAD",
  FAMILY_HEAD: "FAMILY_HEAD",
  UNIT_EXECUTIVE: "UNIT_EXECUTIVE",
  FAMILY_EXECUTIVE: "FAMILY_EXECUTIVE",
} as const;

export type DesignationKey = (typeof DESIGNATION)[keyof typeof DESIGNATION];

/** A campus position maps to one or more designations on the same person. */
export function designationsForPosition(positionKey: string): DesignationKey[] {
  switch (positionKey) {
    case "PRESIDENT":
      return [DESIGNATION.PRESIDENT];
    case "VICE_PRESIDENT":
      return [DESIGNATION.VICE_PRESIDENT];
    case "GENERAL_SECRETARY":
      return [DESIGNATION.GENERAL_SECRETARY];
    case "AGS":
      return [DESIGNATION.ASSISTANT_GENERAL_SECRETARY];
    case "FINANCIAL_SECRETARY":
      return [DESIGNATION.FINANCIAL_SECRETARY];
    case "TREASURER":
      return [DESIGNATION.TREASURER];
    case "SISTERS_WELFARE_CORD":
      // Sister and Welfare are one combined designation, never two tags.
      return [DESIGNATION.SISTER_WELFARE_CORD];
    case "BROTHERS_CORD":
      return [DESIGNATION.BROTHERS_CORD];
    case "ASSISTANT_BROTHERS_CORD":
      return [DESIGNATION.ASSISTANT_BROTHERS_CORD];
    case "ASSISTANT_SISTERS_CORD":
      return [DESIGNATION.ASSISTANT_SISTERS_CORD];
    default:
      return [];
  }
}

/** Unit Heads carry the unit-specific Unit Cord designation. */
export function designationsForUnitHead(): DesignationKey[] {
  return [DESIGNATION.UNIT_HEAD];
}

/**
 * Family Heads carry the Family LC designation. The 500L Family Head also
 * holds the FYB Cord on the same person and the same family-head record.
 */
export function designationsForFamilyHead(familyLevel: string): DesignationKey[] {
  return familyLevel === "500"
    ? [DESIGNATION.FAMILY_HEAD, DESIGNATION.FYB_CORD]
    : [DESIGNATION.FAMILY_HEAD];
}

export function isFybCord(familyLevel: string, isActiveHead: boolean): boolean {
  return isActiveHead && familyLevel === "500";
}

/** Tag display names seeded in the database. */
export const DESIGNATION_NAMES: Record<DesignationKey, string> = {
  PRESIDENT: "President",
  VICE_PRESIDENT: "Vice President",
  GENERAL_SECRETARY: "General Secretary",
  ASSISTANT_GENERAL_SECRETARY: "Asst General Secretary",
  FINANCIAL_SECRETARY: "Financial Secretary",
  TREASURER: "Treasurer",
  SISTER_WELFARE_CORD: "Sister & Welfare Cord",
  BROTHERS_CORD: "Brothers Cord",
  ASSISTANT_BROTHERS_CORD: "Assistant Brothers Cord",
  ASSISTANT_SISTERS_CORD: "Assistant Sisters Cord",
  FYB_CORD: "FYB Cord",
  UNIT_HEAD: "Unit Cord",
  FAMILY_HEAD: "Family LC",
  UNIT_EXECUTIVE: "Unit Exco",
  FAMILY_EXECUTIVE: "Family Exco",
};

/**
 * Display priority for approved tags. Lower is higher. This is used only for
 * presentation; it never grants or removes a permission.
 */
export function designationPriority(key: string): number {
  switch (key) {
    case DESIGNATION.PRESIDENT:
    case DESIGNATION.VICE_PRESIDENT:
    case DESIGNATION.GENERAL_SECRETARY:
    case DESIGNATION.ASSISTANT_GENERAL_SECRETARY:
    case DESIGNATION.FINANCIAL_SECRETARY:
    case DESIGNATION.TREASURER:
    case DESIGNATION.SISTER_WELFARE_CORD:
    case DESIGNATION.BROTHERS_CORD:
    case DESIGNATION.FYB_CORD:
    case DESIGNATION.UNIT_HEAD:
      return 10;
    case DESIGNATION.UNIT_EXECUTIVE:
      return 30;
    case DESIGNATION.ASSISTANT_BROTHERS_CORD:
    case DESIGNATION.ASSISTANT_SISTERS_CORD:
      return 40;
    case DESIGNATION.FAMILY_HEAD:
      return 50;
    case DESIGNATION.FAMILY_EXECUTIVE:
      return 60;
    default:
      return 70;
  }
}

/** Positions that make up a campus Main House Executive Council (configurable). */
export const MAIN_HOUSE_POSITIONS = [
  { key: "PRESIDENT", title: "President", sortOrder: 1 },
  { key: "VICE_PRESIDENT", title: "Vice President", sortOrder: 2 },
  { key: "GENERAL_SECRETARY", title: "General Secretary", sortOrder: 3 },
  { key: "AGS", title: "Asst General Secretary", sortOrder: 4 },
  { key: "FINANCIAL_SECRETARY", title: "Financial Secretary", sortOrder: 5 },
  { key: "TREASURER", title: "Treasurer", sortOrder: 6 },
  { key: "SISTERS_WELFARE_CORD", title: "Sister & Welfare Cord", sortOrder: 7 },
  { key: "BROTHERS_CORD", title: "Brothers Cord", sortOrder: 8 },
] as const;

/** The nine NIFES FUTMinna units. Reference data, configurable in the database. */
export const UNITS = [
  { key: "PRAYER", name: "Prayer", headDesignation: "Prayer Cord", alias: null },
  { key: "BIBLE_STUDY", name: "Bible Study", headDesignation: "Bible Study Cord", alias: null },
  { key: "USHERING", name: "Ushering", headDesignation: "Ushering Cord", alias: null },
  { key: "TECHNICAL", name: "Technical", headDesignation: "Technical Cord", alias: null },
  { key: "CHOIR", name: "Choir", headDesignation: "Music Director", alias: "The Lord's Habitation (TLH)" },
  { key: "PRESS_MEDIA", name: "Press/Media", headDesignation: "Press/Media Cord", alias: null },
  { key: "EVANGELISM", name: "Evangelism", headDesignation: "Evangelism Cord", alias: null },
  { key: "DRAMA", name: "Drama", headDesignation: "Drama Cord", alias: null },
  { key: "ACADEMIC", name: "Academic", headDesignation: "Academic Cord", alias: null },
] as const;

/** Current family/forum configuration. */
export const FAMILIES = [
  { name: "Shalom", level: "100", isPlaceholder: false },
  { name: "Parah", level: "200", isPlaceholder: false },
  { name: "Rehoboth", level: "300", isPlaceholder: false },
  { name: "Glory", level: "400", isPlaceholder: false },
  { name: "Beacon", level: "500", isPlaceholder: false },
] as const;

/** Reference list only. Never used as a restrictive enum or mandatory dropdown. */
export const CARDINAL_PROGRAMS = [
  "Freshers' Summit",
  "Discipleship Training",
  "Leadership Training Programme",
  "Bible Training",
  "Missions & Evangelism Training",
  "DCG Facilitators Training",
  "Post Campus Training",
  "Project 10:10 (LIFE Outreach)",
  "Easter Discipleship Conference",
  "Advanced Leadership Training Programme",
  "Leadership Training Conference",
  "National Delegates Prayer Conference",
  "National Missions Conference",
] as const;
