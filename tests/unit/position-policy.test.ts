import { describe, expect, it } from "vitest";
import {
  validatePositionAssignment,
  type ExistingPositionAssignment,
  type PositionCandidate,
} from "@/modules/positions/position.policy";
import { EXECUTIVE_CATEGORY } from "@/modules/positions/position.types";

const campusId = "campus-gk";
const member = { campusId, gender: "MALE" as const };

function existing(
  category: PositionCandidate["category"],
  overrides: Partial<ExistingPositionAssignment> = {},
): ExistingPositionAssignment {
  return {
    id: `${category}-existing`,
    category,
    title: category,
    campusId,
    unitId: null,
    familyId: null,
    countsAsMainHouse:
      category === EXECUTIVE_CATEGORY.MAIN_HOUSE || category === EXECUTIVE_CATEGORY.UNIT_HEAD,
    isUnitHead: category === EXECUTIVE_CATEGORY.UNIT_HEAD,
    isUnitExco: category === EXECUTIVE_CATEGORY.UNIT_EXCO,
    isForumHead: category === EXECUTIVE_CATEGORY.FORUM_HEAD,
    isForumExco: category === EXECUTIVE_CATEGORY.FORUM_EXCO,
    isAssistantCord:
      category === EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD ||
      category === EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD,
    genderEligibility: null,
    sourceType: "TEST",
    sourceId: "source",
    ...overrides,
  };
}

function proposed(
  category: PositionCandidate["category"],
  overrides: Partial<PositionCandidate> = {},
): PositionCandidate {
  return {
    category,
    title: category,
    campusId,
    unitId: null,
    familyId: null,
    countsAsMainHouse:
      category === EXECUTIVE_CATEGORY.MAIN_HOUSE || category === EXECUTIVE_CATEGORY.UNIT_HEAD,
    isUnitHead: category === EXECUTIVE_CATEGORY.UNIT_HEAD,
    isUnitExco: category === EXECUTIVE_CATEGORY.UNIT_EXCO,
    isForumHead: category === EXECUTIVE_CATEGORY.FORUM_HEAD,
    isForumExco: category === EXECUTIVE_CATEGORY.FORUM_EXCO,
    isAssistantCord:
      category === EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD ||
      category === EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD,
    genderEligibility: null,
    sourceType: "TEST",
    sourceId: null,
    ...overrides,
  };
}

describe("executive position combination policy", () => {
  it("rejects a second Main House position", () => {
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.MAIN_HOUSE)],
        proposed: proposed(EXECUTIVE_CATEGORY.MAIN_HOUSE),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "MAIN_HOUSE_LIMIT" });
  });

  it("rejects a Main House position while a Unit position is active", () => {
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.UNIT_EXCO)],
        proposed: proposed(EXECUTIVE_CATEGORY.MAIN_HOUSE),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "MAIN_HOUSE_UNIT_CONFLICT" });
  });

  it("rejects a Unit position while a Main House position is active", () => {
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.MAIN_HOUSE)],
        proposed: proposed(EXECUTIVE_CATEGORY.UNIT_HEAD),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "MAIN_HOUSE_UNIT_CONFLICT" });
  });

  it("rejects a second Unit position, including a different unit", () => {
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.UNIT_HEAD, { unitId: "unit-a" })],
        proposed: proposed(EXECUTIVE_CATEGORY.UNIT_EXCO, { unitId: "unit-b" }),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "UNIT_LIMIT" });
  });

  it("allows a Forum position with a Main House or Unit position", () => {
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.MAIN_HOUSE)],
        proposed: proposed(EXECUTIVE_CATEGORY.FORUM_HEAD, { familyId: "family-a" }),
        member,
      }).ok,
    ).toBe(true);
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.UNIT_EXCO, { unitId: "unit-a" })],
        proposed: proposed(EXECUTIVE_CATEGORY.FORUM_EXCO, { familyId: "family-a" }),
        member,
      }).ok,
    ).toBe(true);
  });

  it("allows Assistant Cord positions with Main House, Unit and Forum positions", () => {
    expect(
      validatePositionAssignment({
        existing: [
          existing(EXECUTIVE_CATEGORY.MAIN_HOUSE),
          existing(EXECUTIVE_CATEGORY.FORUM_HEAD, { familyId: "family-a" }),
        ],
        proposed: proposed(EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD, { genderEligibility: "MALE" }),
        member,
      }).ok,
    ).toBe(true);
  });

  it("rejects a second Forum Head but allows multiple Forum Executives", () => {
    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.FORUM_HEAD, { familyId: "family-a" })],
        proposed: proposed(EXECUTIVE_CATEGORY.FORUM_HEAD, { familyId: "family-b" }),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "FORUM_HEAD_LIMIT" });

    expect(
      validatePositionAssignment({
        existing: [existing(EXECUTIVE_CATEGORY.FORUM_EXCO, { familyId: "family-a" })],
        proposed: proposed(EXECUTIVE_CATEGORY.FORUM_EXCO, { familyId: "family-b" }),
        member,
      }).ok,
    ).toBe(true);
  });

  it("enforces gender eligibility and campus scope", () => {
    expect(
      validatePositionAssignment({
        existing: [],
        proposed: proposed(EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD, { genderEligibility: "FEMALE" }),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "GENDER_MISMATCH" });

    expect(
      validatePositionAssignment({
        existing: [],
        proposed: proposed(EXECUTIVE_CATEGORY.MAIN_HOUSE, { campusId: "campus-bosso" }),
        member,
      }),
    ).toMatchObject({ ok: false, reason: "CAMPUS_MISMATCH" });
  });

  it("ignores the assignment being replaced", () => {
    const current = existing(EXECUTIVE_CATEGORY.UNIT_HEAD, { id: "same", sourceId: "same" });
    expect(
      validatePositionAssignment({
        existing: [current],
        proposed: proposed(EXECUTIVE_CATEGORY.UNIT_HEAD),
        member,
        ignoreAssignmentId: current.id,
      }).ok,
    ).toBe(true);
  });
});
