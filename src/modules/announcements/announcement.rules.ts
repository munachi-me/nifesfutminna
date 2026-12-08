import { can, type Actor } from "@/lib/rbac/authorize";

export type AnnouncementAudience =
  | "PUBLIC"
  | "ALL_MEMBERS"
  | "BOTH_CAMPUSES"
  | "CAMPUS"
  | "UNIT"
  | "FAMILY"
  | "DCG"
  | "DCG_ALL";

export interface AnnouncementScope {
  audience: AnnouncementAudience;
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  expiresAt?: Date | null;
}

export interface ViewerContext {
  userId?: string | null;
  status?: "ACTIVE" | "SUSPENDED" | "GRADUATED" | "DEACTIVATED" | null;
  campusId?: string | null;
  unitIds?: string[];
  familyIds?: string[];
  dcgGroupIds?: string[];
}

/** Server-side audience rule. Hiding an announcement in the UI is not access control. */
export function canViewAnnouncement(
  viewer: ViewerContext | null,
  announcement: AnnouncementScope,
  now: Date = new Date(),
): boolean {
  if (announcement.status !== "PUBLISHED") return false;
  if (announcement.expiresAt && announcement.expiresAt <= now) return false;
  if (announcement.audience === "PUBLIC") return true;
  if (!viewer?.userId || viewer.status !== "ACTIVE") return false;

  switch (announcement.audience) {
    case "ALL_MEMBERS":
    case "BOTH_CAMPUSES":
      return true;
    case "CAMPUS":
      return Boolean(viewer.campusId) && viewer.campusId === announcement.campusId;
    case "UNIT":
      return Boolean(announcement.unitId) && (viewer.unitIds ?? []).includes(announcement.unitId!);
    case "FAMILY":
      return Boolean(announcement.familyId) && (viewer.familyIds ?? []).includes(announcement.familyId!);
    case "DCG":
      return Boolean(announcement.dcgGroupId) && (viewer.dcgGroupIds ?? []).includes(announcement.dcgGroupId!);
    case "DCG_ALL":
      return Boolean(viewer.campusId) && viewer.campusId === announcement.campusId && (viewer.dcgGroupIds ?? []).length > 0;
    default:
      return false;
  }
}

/**
 * Publishing authority per audience. Cross-campus audiences require a
 * system-scoped administrator; campus/unit/family audiences require a
 * matching scoped permission.
 */
export function canPublishAnnouncement(actor: Actor, announcement: AnnouncementScope): boolean {
  switch (announcement.audience) {
    case "PUBLIC":
      if (!announcement.campusId) return can(actor, "announcements:manage", {});
      return can(actor, "announcements:manage", { campusId: announcement.campusId });
    case "ALL_MEMBERS":
    case "BOTH_CAMPUSES":
      return can(actor, "announcements:manage", {});
    case "CAMPUS":
      return can(actor, "announcements:manage", { campusId: announcement.campusId });
    case "UNIT":
      return (
        can(actor, "announcements:manage", { unitId: announcement.unitId }) ||
        can(actor, "announcements:manage", { campusId: announcement.campusId })
      );
    case "FAMILY":
      return (
        can(actor, "announcements:manage", { familyId: announcement.familyId }) ||
        can(actor, "announcements:manage", { campusId: announcement.campusId })
      );
    case "DCG":
      return (
        can(actor, "announcements:manage", { dcgGroupId: announcement.dcgGroupId }) ||
        can(actor, "dcg:cell.manage", { campusId: announcement.campusId, dcgGroupId: announcement.dcgGroupId }) ||
        can(actor, "dcg:manage", { campusId: announcement.campusId })
      );
    case "DCG_ALL":
      return can(actor, "dcg:content.manage", { campusId: announcement.campusId });
    default:
      return false;
  }
}

/**
 * Permanent deletion is available to the Super Administrator and to the
 * announcement's own unit/family administrator. Campus-wide and cross-campus
 * announcements remain Super Administrator-only.
 */
export function canDeleteAnnouncement(actor: Actor, announcement: AnnouncementScope): boolean {
  if (can(actor, "system:manage", {})) return true;
  if (announcement.audience === "UNIT" && announcement.unitId) {
    return can(actor, "announcements:manage", { unitId: announcement.unitId });
  }
  if (announcement.audience === "FAMILY" && announcement.familyId) {
    return can(actor, "announcements:manage", { familyId: announcement.familyId });
  }
  if (announcement.audience === "DCG" && announcement.dcgGroupId) {
    return can(actor, "dcg:cell.manage", { campusId: announcement.campusId, dcgGroupId: announcement.dcgGroupId });
  }
  if (announcement.audience === "DCG_ALL") {
    return can(actor, "dcg:content.manage", { campusId: announcement.campusId });
  }
  return false;
}

export function validateAnnouncementScope(announcement: AnnouncementScope): string | null {
  switch (announcement.audience) {
    case "CAMPUS":
      return announcement.campusId ? null : "CAMPUS_REQUIRED";
    case "UNIT":
      return announcement.unitId ? null : "UNIT_REQUIRED";
    case "FAMILY":
      return announcement.familyId ? null : "FAMILY_REQUIRED";
    case "DCG":
      return announcement.dcgGroupId ? null : "DCG_REQUIRED";
    case "DCG_ALL":
      return announcement.campusId ? null : "CAMPUS_REQUIRED";
    default:
      return null;
  }
}

/** Filter expression used by member announcement queries. */
export function memberAudienceWhere(viewer: ViewerContext) {
  const unitIds = viewer.unitIds ?? [];
  const familyIds = viewer.familyIds ?? [];
  const dcgGroupIds = viewer.dcgGroupIds ?? [];
  return {
    OR: [
      { audience: "ALL_MEMBERS" as const },
      { audience: "BOTH_CAMPUSES" as const },
      ...(viewer.campusId ? [{ audience: "CAMPUS" as const, campusId: viewer.campusId }] : []),
      { audience: "UNIT" as const, unitId: { in: unitIds.length ? unitIds : ["none"] } },
      { audience: "FAMILY" as const, familyId: { in: familyIds.length ? familyIds : ["none"] } },
      { audience: "DCG" as const, dcgGroupId: { in: dcgGroupIds.length ? dcgGroupIds : ["none"] } },
      ...(viewer.campusId && dcgGroupIds.length > 0
        ? [{ audience: "DCG_ALL" as const, campusId: viewer.campusId }]
        : []),
    ],
  };
}
