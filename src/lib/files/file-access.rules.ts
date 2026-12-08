/**
 * Private-file authorization. Provider URLs are never sent to clients for
 * private files; retrieval always passes through this decision and the
 * backend stream in src/modules/files/files.service.ts.
 */
import type { Actor, ResourceScope } from "@/lib/rbac/authorize";
import { can } from "@/lib/rbac/authorize";

export type FileVisibility = "PUBLIC" | "PRIVATE" | "QUARANTINED";

export interface FileRecordLike {
  visibility: FileVisibility;
  ownerId?: string | null;
  scopeCampusId?: string | null;
  scopeUnitId?: string | null;
  scopeFamilyId?: string | null;
  scopeDcgGroupId?: string | null;
}

export type FileAccessDecision =
  | { granted: true }
  | { granted: false; reason: "QUARANTINED" | "UNAUTHENTICATED" | "NO_PERMISSION" };

export function canAccessFile(
  actor: Actor | null,
  file: FileRecordLike,
  extraScope: ResourceScope = {},
): FileAccessDecision {
  if (file.visibility === "QUARANTINED") return { granted: false, reason: "QUARANTINED" };
  if (file.visibility === "PUBLIC") return { granted: true };
  if (!actor) return { granted: false, reason: "UNAUTHENTICATED" };
  if (file.ownerId && file.ownerId === actor.id) return { granted: true };

  const granted = can(actor, "files:read.private", {
    campusId: file.scopeCampusId ?? extraScope.campusId,
    unitId: file.scopeUnitId ?? extraScope.unitId,
    familyId: file.scopeFamilyId ?? extraScope.familyId,
    dcgGroupId: file.scopeDcgGroupId ?? extraScope.dcgGroupId,
  });
  return granted ? { granted: true } : { granted: false, reason: "NO_PERMISSION" };
}
