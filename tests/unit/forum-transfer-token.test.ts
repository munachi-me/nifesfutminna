import { describe, expect, it } from "vitest";
import { forumTransferToken } from "@/modules/membership/forum.service";

function token(members: string[], level = "200") {
  return forumTransferToken({
    campusId: "campus-gk",
    direction: "promote",
    fromLevel: level,
    toLevel: "300",
    families: [{ id: "family-1", academicLevel: level, memberships: members.map((id) => ({ user: { id } })) }],
  });
}

describe("forum transfer preview token", () => {
  it("is stable regardless of membership order", () => {
    expect(token(["member-b", "member-a"])).toBe(token(["member-a", "member-b"]));
  });

  it("changes when a member joins or leaves after preview", () => {
    const before = token(["member-a"]);
    expect(token(["member-a", "member-b"])).not.toBe(before);
    expect(token([])).not.toBe(before);
  });

  it("changes when the source level or target changes", () => {
    const base = token(["member-a"]);
    expect(token(["member-a"], "300")).not.toBe(base);
    expect(forumTransferToken({
      campusId: "campus-gk",
      direction: "promote",
      fromLevel: "200",
      toLevel: "400",
      families: [{ id: "family-1", academicLevel: "200", memberships: [{ user: { id: "member-a" } }] }],
    })).not.toBe(base);
  });
});
