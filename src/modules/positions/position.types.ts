export const EXECUTIVE_CATEGORY = {
  MAIN_HOUSE: "MAIN_HOUSE",
  UNIT_HEAD: "UNIT_HEAD",
  UNIT_EXCO: "UNIT_EXCO",
  FORUM_HEAD: "FORUM_HEAD",
  FORUM_EXCO: "FORUM_EXCO",
  ASSISTANT_BROTHERS_CORD: "ASSISTANT_BROTHERS_CORD",
  ASSISTANT_SISTERS_CORD: "ASSISTANT_SISTERS_CORD",
} as const;

export type ExecutiveCategory = (typeof EXECUTIVE_CATEGORY)[keyof typeof EXECUTIVE_CATEGORY];

export const EXECUTIVE_CATEGORY_LABELS: Record<ExecutiveCategory, string> = {
  MAIN_HOUSE: "Main House Executive",
  UNIT_HEAD: "Unit Head (Main House)",
  UNIT_EXCO: "Unit Executive",
  FORUM_HEAD: "Forum / Family Head",
  FORUM_EXCO: "Forum / Family Executive",
  ASSISTANT_BROTHERS_CORD: "Assistant Brothers Cord",
  ASSISTANT_SISTERS_CORD: "Assistant Sisters Cord",
};

/** Lower number is displayed first. */
export const EXECUTIVE_CATEGORY_PRIORITY: Record<ExecutiveCategory, number> = {
  MAIN_HOUSE: 10,
  UNIT_HEAD: 10,
  UNIT_EXCO: 30,
  ASSISTANT_BROTHERS_CORD: 40,
  ASSISTANT_SISTERS_CORD: 40,
  FORUM_HEAD: 50,
  FORUM_EXCO: 60,
};

export const ASSISTANT_CORD_CATEGORIES = [
  EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
  EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD,
] as const;

export type AssistantCordCategory = (typeof ASSISTANT_CORD_CATEGORIES)[number];

export function isAssistantCordCategory(value: string): value is AssistantCordCategory {
  return (ASSISTANT_CORD_CATEGORIES as readonly string[]).includes(value);
}

export function countsAsMainHouse(category: ExecutiveCategory): boolean {
  return category === EXECUTIVE_CATEGORY.MAIN_HOUSE || category === EXECUTIVE_CATEGORY.UNIT_HEAD;
}

export function isUnitCategory(category: ExecutiveCategory): boolean {
  return category === EXECUTIVE_CATEGORY.UNIT_HEAD || category === EXECUTIVE_CATEGORY.UNIT_EXCO;
}

export function isForumCategory(category: ExecutiveCategory): boolean {
  return category === EXECUTIVE_CATEGORY.FORUM_HEAD || category === EXECUTIVE_CATEGORY.FORUM_EXCO;
}

export function assistantCategoryForGender(gender: "MALE" | "FEMALE"): AssistantCordCategory {
  return gender === "MALE"
    ? EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD
    : EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD;
}

/** User-facing explanations for server-side position policy failures. */
export const POSITION_ERROR_LABELS: Record<string, string> = {
  POSITION_OCCUPIED: "That position already has an active holder. End the current appointment before assigning another person.",
  MAIN_HOUSE_LIMIT: "This member already holds a Main House position. End the existing Main House appointment before assigning another.",
  MAIN_HOUSE_UNIT_CONFLICT: "A Main House Executive cannot hold a Unit Head or Unit Executive position. End the conflicting appointment first.",
  UNIT_LIMIT: "This member already holds a Unit Head or Unit Executive position. A member can hold only one Unit position at a time.",
  FORUM_HEAD_LIMIT: "This member is already a Forum / Family Head. End that appointment before assigning another Forum Head position.",
  GENDER_MISMATCH: "This position is restricted to the matching gender.",
  CAMPUS_MISMATCH: "The member and the position must belong to the same campus.",
  ASSIGNMENT_FORBIDDEN: "That appointment requires campus President, Vice President or Super Administrator authority.",
};
