import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  context: null as { userId: string; assignmentId: string } | null,
  session: null as { user: { id: string } } | null,
  superSession: null as { exp: number } | null,
  user: null as Record<string, unknown> | null,
  active: null as Record<string, unknown> | null,
  workspace: "",
}));

vi.mock("next/headers", () => ({
  headers: async () => {
    const value = new Headers();
    if (state.workspace) value.set("x-nifes-workspace", state.workspace);
    value.set("x-nifes-campus", "GK");
    return value;
  },
}));
vi.mock("@/lib/auth/auth", () => {
  const auth = { api: { getSession: async () => state.session } };
  return {
    MEMBER_SESSION_SECONDS: 7 * 24 * 60 * 60,
    auth,
    authForCampus: () => auth,
  };
});
vi.mock("@/lib/auth/admin-context", () => ({ getAdminContext: async () => state.context }));
vi.mock("@/lib/db/client", () => {
  const prisma = { user: { findUnique: async () => state.user } };
  return { prisma, getCampusPrisma: () => prisma };
});
vi.mock("@/modules/administration/admin-positions", () => ({
  getActiveAdminAssignment: async () => state.active,
}));
vi.mock("@/lib/auth/super-admin", () => ({
  getSuperAdminSession: async () => state.superSession,
}));

import { getOrdinaryAdminActor } from "@/lib/auth/admin-server";
import { getSuperAdminActor } from "@/lib/auth/super-admin-server";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { MEMBER_SESSION_SECONDS } from "@/lib/auth/auth";
import { SESSION_POLICY, adminSessionExpiry, memberSessionExpiry } from "@/lib/auth/session";

const ordinaryUser = {
  id: "member-admin",
  status: "ACTIVE",
  gender: "MALE",
  campusId: "gk",
  tags: [],
};

const activeAssignment = {
  assignment: {
    id: "assignment-1",
    roleId: "role-1",
    scopeType: "CAMPUS",
    campusId: "gk",
    unitId: null,
    familyId: null,
    dcgGroupId: null,
    genderScope: null,
    effectiveFrom: new Date(0),
    effectiveUntil: null,
    role: {
      key: "CAMPUS_PRESIDENT",
      rolePerms: [{ permission: { key: "members:read" } }],
    },
  },
  option: { label: "President" },
};

describe("ordinary administrator and Super Administrator boundaries", () => {
  beforeEach(() => {
    state.context = null;
    state.session = null;
    state.superSession = null;
    state.user = ordinaryUser;
    state.active = activeAssignment;
    state.workspace = "";
  });

  it("does not resolve an ordinary admin from a Super Administrator session alone", async () => {
    state.superSession = { exp: Date.now() + 60_000 };
    await expect(getOrdinaryAdminActor()).resolves.toBeNull();
  });

  it("keeps the ordinary admin identity when both cookies exist", async () => {
    state.context = { userId: "member-admin", assignmentId: "assignment-1" };
    state.session = { user: { id: "member-admin" } };
    state.superSession = { exp: Date.now() + 60_000 };

    const actor = await getOrdinaryAdminActor();
    expect(actor?.isSuperAdmin).toBe(false);
    expect(actor?.id).toBe("member-admin");
    expect(actor?.roleLabel).toBe("President");
  });

  it("resolves the shared workspace as Super Administrator only when no ordinary admin exists", async () => {
    state.superSession = { exp: Date.now() + 60_000 };
    const actor = await getWorkspaceActor();
    expect(actor?.isSuperAdmin).toBe(true);
    expect(actor?.id).toBe("super_admin");
  });

  it("lets the route header decide when both cookies exist", async () => {
    state.context = { userId: "member-admin", assignmentId: "assignment-1" };
    state.session = { user: { id: "member-admin" } };
    state.superSession = { exp: Date.now() + 60_000 };

    state.workspace = "super";
    expect((await getWorkspaceActor())?.isSuperAdmin).toBe(true);

    state.workspace = "ordinary";
    expect((await getWorkspaceActor())?.isSuperAdmin).toBe(false);
  });

  it("does not satisfy Super Administrator authorization with a Better Auth member session", async () => {
    state.session = { user: { id: "member-admin" } };
    state.context = { userId: "member-admin", assignmentId: "assignment-1" };
    await expect(getSuperAdminActor()).resolves.toBeNull();
  });

  it("uses seven-day member sessions and eight-hour administrator contexts", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    expect(SESSION_POLICY.memberInactivityDays).toBe(7);
    expect(SESSION_POLICY.adminInactivityHours).toBe(8);
    expect(MEMBER_SESSION_SECONDS).toBe(7 * 24 * 60 * 60);
    expect(memberSessionExpiry(now).toISOString()).toBe("2026-01-08T00:00:00.000Z");
    expect(adminSessionExpiry(now).toISOString()).toBe("2026-01-01T08:00:00.000Z");
  });
});
