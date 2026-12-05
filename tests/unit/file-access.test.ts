import { describe, expect, it } from "vitest";
import { canAccessFile } from "@/lib/files/file-access.rules";
import type { Actor } from "@/lib/rbac/authorize";

const verifiedActor: Actor = {
  id: "member-1",
  status: "VERIFIED",
  assignments: [{ roleId: "r", roleKey: "UNIT_HEAD", scopeType: "UNIT", unitId: "unit-a", permissions: ["files:read.private"] }],
};

describe("private file access (spec 9.4, test 11)", () => {
  it("denies unauthenticated access to private files", () => {
    const d = canAccessFile(null, { visibility: "PRIVATE", ownerId: "member-1", scopeUnitId: "unit-a" });
    expect(d).toEqual({ granted: false, reason: "UNAUTHENTICATED" });
  });
  it("denies a member without the scoped files:read.private permission", () => {
    const outsider: Actor = { id: "member-2", status: "VERIFIED", assignments: [] };
    const d = canAccessFile(outsider, { visibility: "PRIVATE", ownerId: "member-1", scopeUnitId: "unit-a" });
    expect(d.granted).toBe(false);
  });
  it("grants the owner", () => {
    expect(canAccessFile(verifiedActor, { visibility: "PRIVATE", ownerId: "member-1" }).granted).toBe(true);
  });
  it("grants scoped permission holders only within their scope", () => {
    expect(canAccessFile(verifiedActor, { visibility: "PRIVATE", scopeUnitId: "unit-a" }).granted).toBe(true);
    expect(canAccessFile(verifiedActor, { visibility: "PRIVATE", scopeUnitId: "unit-b" }).granted).toBe(false);
  });
  it("quarantined files are never accessible", () => {
    const s = actorWithSuper();
    expect(canAccessFile(s, { visibility: "QUARANTINED" }).granted).toBe(false);
  });
  it("public files are accessible to everyone", () => {
    expect(canAccessFile(null, { visibility: "PUBLIC" }).granted).toBe(true);
  });
});

function actorWithSuper(): Actor {
  return { id: "sa", status: "VERIFIED", assignments: [{ roleId: "r", roleKey: "SUPER_ADMIN", scopeType: "SYSTEM", permissions: ["files:read.private"] }] };
}
