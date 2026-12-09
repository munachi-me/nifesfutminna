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
  SISTERS_CORD: "SISTERS_CORD",
  WELFARE_CORD: "WELFARE_CORD",
  BROTHERS_CORD: "BROTHERS_CORD",
  FYB_CORD: "FYB_CORD",
  UNIT_HEAD: "UNIT_HEAD",
  FAMILY_HEAD: "FAMILY_HEAD",
  UNIT_EXECUTIVE: "UNIT_EXECUTIVE",
  FAMILY_EXECUTIVE: "FAMILY_EXECUTIVE",
  LEVEL_CORD: "LEVEL_CORD",
  CAMPUS_EXCO: "CAMPUS_EXCO",
} as const;

export type DesignationKey = (typeof DESIGNATION)[keyof typeof DESIGNATION];

/** A campus position maps to one or more designations on the same person. */
export function designationsForPosition(positionKey: string): DesignationKey[] {
  switch (positionKey) {
    case "PRESIDENT":
      return [DESIGNATION.PRESIDENT, DESIGNATION.CAMPUS_EXCO];
    case "VICE_PRESIDENT":
      return [DESIGNATION.VICE_PRESIDENT, DESIGNATION.CAMPUS_EXCO];
    case "GENERAL_SECRETARY":
      return [DESIGNATION.GENERAL_SECRETARY, DESIGNATION.CAMPUS_EXCO];
    case "AGS":
      return [DESIGNATION.ASSISTANT_GENERAL_SECRETARY, DESIGNATION.CAMPUS_EXCO];
    case "FINANCIAL_SECRETARY":
      return [DESIGNATION.FINANCIAL_SECRETARY, DESIGNATION.CAMPUS_EXCO];
    case "TREASURER":
      return [DESIGNATION.TREASURER, DESIGNATION.CAMPUS_EXCO];
    case "SISTERS_WELFARE_CORD":
      // One person holds the Sisters and Welfare designations.
      return [DESIGNATION.SISTERS_CORD, DESIGNATION.WELFARE_CORD, DESIGNATION.CAMPUS_EXCO];
    case "BROTHERS_CORD":
      return [DESIGNATION.BROTHERS_CORD, DESIGNATION.CAMPUS_EXCO];
    default:
      return [];
  }
}

/** Every Unit Head is also a member of the Campus Main House Excos. */
export function designationsForUnitHead(): DesignationKey[] {
  return [DESIGNATION.UNIT_HEAD, DESIGNATION.CAMPUS_EXCO];
}

/**
 * Family Heads are Level Cords. The FYB Cord follows the 500L forum's Family
 * Head, who also sits on the Campus Main House Excos.
 */
export function designationsForFamilyHead(familyLevel: string): DesignationKey[] {
  if (familyLevel === "500") {
    return [DESIGNATION.FAMILY_HEAD, DESIGNATION.LEVEL_CORD, DESIGNATION.FYB_CORD, DESIGNATION.CAMPUS_EXCO];
  }
  return [DESIGNATION.FAMILY_HEAD, DESIGNATION.LEVEL_CORD];
}

export function isFybCord(familyLevel: string, isActiveHead: boolean): boolean {
  return isActiveHead && familyLevel === "500";
}

/** Tag display names seeded in the database. */
export const DESIGNATION_NAMES: Record<DesignationKey, string> = {
  PRESIDENT: "President",
  VICE_PRESIDENT: "Vice-President",
  GENERAL_SECRETARY: "General Secretary",
  ASSISTANT_GENERAL_SECRETARY: "Assistant General Secretary",
  FINANCIAL_SECRETARY: "Financial Secretary",
  TREASURER: "Treasurer",
  SISTERS_CORD: "Sisters Cord",
  WELFARE_CORD: "Welfare Cord",
  BROTHERS_CORD: "Brothers Cord",
  FYB_CORD: "FYB Cord",
  UNIT_HEAD: "Unit Head",
  FAMILY_HEAD: "Forum Head",
  UNIT_EXECUTIVE: "Unit Exco",
  FAMILY_EXECUTIVE: "Family Exco",
  LEVEL_CORD: "Level Cord",
  CAMPUS_EXCO: "Campus Exco",
};

/** Positions that make up a campus Main House Executive Council (configurable). */
export const MAIN_HOUSE_POSITIONS = [
  { key: "PRESIDENT", title: "President", sortOrder: 1 },
  { key: "VICE_PRESIDENT", title: "Vice-President", sortOrder: 2 },
  { key: "GENERAL_SECRETARY", title: "General Secretary", sortOrder: 3 },
  { key: "AGS", title: "Assistant General Secretary", sortOrder: 4 },
  { key: "FINANCIAL_SECRETARY", title: "Financial Secretary", sortOrder: 5 },
  { key: "TREASURER", title: "Treasurer", sortOrder: 6 },
  { key: "SISTERS_WELFARE_CORD", title: "Sisters and Welfare Cord", sortOrder: 7 },
  { key: "BROTHERS_CORD", title: "Brothers Cord", sortOrder: 8 },
] as const;

/** The nine NIFES FUTMinna units. Reference data, configurable in the database. */
export const UNITS = [
  { key: "PRAYER", name: "Prayer", headDesignation: "Prayer Cord", alias: null },
  { key: "BIBLE_STUDY", name: "Bible Study", headDesignation: "Bible Study Cord", alias: null },
  { key: "USHERING", name: "Ushering", headDesignation: "Ushering Cord", alias: null },
  { key: "TECHNICAL", name: "Technical", headDesignation: "Technical Cord", alias: null },
  { key: "CHOIR", name: "Choir", headDesignation: "Music Director", alias: "The Lord's Habitation (TLH)" },
  { key: "PRESS_MEDIA", name: "Press", headDesignation: "Press Cord", alias: null },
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
