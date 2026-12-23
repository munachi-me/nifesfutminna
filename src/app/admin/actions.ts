"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getSuperAdminActor } from "@/lib/auth/super-admin-server";
import { can } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import { campusOwners } from "@/lib/db/campus-owner";
import { runWithCampus } from "@/lib/db/campus-context";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { campusKeyFromWorkspaceBase } from "@/lib/routes";
import { groupCampusRecordValues } from "@/lib/bulk-selection";
import {
  addFamilyMember,
  addUnitMember,
  assignFamilyHead,
  assignUnitHead,
  decideFamilyApplication,
  decideUnitApplication,
  reassignFamily,
  removeFamilyHead,
  removeUnitHead,
  setMembershipStatus,
} from "@/modules/membership/membership.service";
import { assignCampusPosition, removeCampusPosition } from "@/modules/leadership/leadership.service";
import {
  assignFamilyExecutive,
  assignUnitExecutive,
  removeFamilyExecutive,
  removeUnitExecutive,
} from "@/modules/leadership/leadership-executives.service";
import { approveProgram, cancelOrPostpone, createProgram, updateProgram } from "@/modules/programs/programs.service";
import {
  archiveAnnouncement,
  createAnnouncement,
  publishAnnouncement,
  updateAnnouncement,
} from "@/modules/announcements/announcement.service";
import {
  closeSession,
  correctRecord,
  markManually,
  openSession,
  reopenSession,
} from "@/modules/attendance/attendance.service";
import { reviewServiceRequest } from "@/modules/services/service-requests.service";
import { decideMembershipExit } from "@/modules/membership-exit/exit.service";
import {
  addDcgMember,
  assignDcgFacilitator,
  cancelDcgMeeting,
  createDcgAnnouncement,
  createDcgGroup,
  createDcgMeeting,
  decideDcgMembership,
  deleteDcgResource,
  removeDcgFacilitator,
  removeDcgMember,
  setDcgGroupActive,
  updateDcgGroup,
  updateDcgMeeting,
  updateDcgResource,
  uploadDcgResource,
} from "@/modules/dcg/dcg.service";
import {
  deleteAnnouncement,
  deleteDcgGroup,
  deleteFamily,
  deleteMemberPermanently,
  deleteProgram,
  deleteUnit,
} from "@/modules/system/purge.service";
import { updateFamily, updateUnit } from "@/modules/organization/organization.service";
import { setAccountStatus } from "@/modules/members/member.service";
import { transferMemberCampus } from "@/modules/members/campus-transfer.service";
import { promoteForums } from "@/modules/membership/forum.service";
import { issueTrainingCompletion } from "@/modules/training/training.service";
import { reviewAccountDeletionRequest } from "@/modules/members/account-deletion.service";
import { deleteFile, recordStorageUsage, uploadFile } from "@/modules/files/files.service";
import { retryAssetDeletionJobs } from "@/modules/files/asset-cleanup.service";
import { retryEmailDelivery } from "@/modules/notifications/services/email.service";
import {
  generateBirthdayFlyerForMember,
  regenerateBirthdayFlyer,
  saveBirthdayTemplate,
  setBirthdayOccurrenceExclusion,
  setBirthdayPublication,
} from "@/modules/birthdays/birthday-celebration.service";
import { recordAudit } from "@/modules/audit/audit.service";
import { actorAuditFields } from "@/lib/rbac/actor";
import { parseDateTimeInput } from "@/lib/datetime";
import { reconcileFybCordDesignations } from "@/modules/leadership/leadership.service";
import {
  BULK_CLEANUP_DATASETS,
  performBulkCleanupAcrossCampuses,
  type BulkCleanupDataset,
} from "@/modules/system/bulk-cleanup.service";
import {
  appointFamilyAnnouncementExco,
  appointUnitAnnouncementExco,
  revokeAnnouncementExco,
} from "@/modules/membership/announcement-exco.service";
import {
  assignAdministrativePosition,
  revokeAdministrativeAssignment,
} from "@/modules/administration/administrative-assignments.service";
import { removeAssistantCord } from "@/modules/positions/position-assignments.service";
import type { ServiceStatus } from "@/modules/services/service-requests.rules";
import type { AnnouncementAudience } from "@/modules/announcements/announcement.rules";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function optional(form: FormData, key: string): string | null {
  const raw = value(form, key);
  return raw.length > 0 ? raw : null;
}

function dateTime(form: FormData, key: string): Date {
  return parseDateTimeInput(value(form, key)) ?? new Date(NaN);
}

function optionalDateTime(form: FormData, key: string): Date | undefined {
  const raw = optional(form, key);
  return raw ? parseDateTimeInput(raw) ?? new Date(NaN) : undefined;
}

function withCampusContext(actor: { isSuperAdmin: boolean; campusKey?: string | null }, path: string): string {
  if (!actor.isSuperAdmin || !actor.campusKey) return path;
  if (path.startsWith("/super-admin/campuses/")) return path;
  if (/[?&]campus=/.test(path)) return path;
  return `${path}${path.includes("?") ? "&" : "?"}campus=${actor.campusKey.toLowerCase()}`;
}

function workspacePath(actor: { isSuperAdmin: boolean; workspaceBase?: string; campusKey?: string | null }, path: string): string {
  const campusKey = actor.campusKey?.toLowerCase();
  const base =
    actor.workspaceBase ??
    (actor.isSuperAdmin ? "/super-admin" : campusKey ? `/admin/campuses/${campusKey}` : "/admin");
  if (path === base || path.startsWith(`${base}/`) || path.startsWith(`${base}?`)) return withCampusContext(actor, path);

  const root = base.startsWith("/admin") ? "/admin" : base.startsWith("/super-admin") ? "/super-admin" : null;
  if (!root) return path;

  let target = path;
  if (target.startsWith("/admin/campus/") || target.startsWith("/admin/campuses/")) {
    target = target.replace(/^\/admin\/campuses?\/[^/]+/, "/admin");
  } else if (target.startsWith("/super-admin/campuses/")) {
    target = target.replace(/^\/super-admin\/campuses\/[^/]+/, "/super-admin");
  }

  if (target === root) return withCampusContext(actor, base);
  if (target.startsWith(`${root}?`)) return withCampusContext(actor, `${base}${target.slice(root.length)}`);
  if (target.startsWith(`${root}/`)) return withCampusContext(actor, `${base}${target.slice(root.length)}`);
  return withCampusContext(actor, path);
}
function workspaceRedirect(actor: { isSuperAdmin: boolean; workspaceBase?: string; campusKey?: string | null }, path: string): never {
  redirect(workspacePath(actor, path));
}

function withResult(path: string, key: string, result: { ok: boolean; reason?: string }): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${result.ok ? `${key}=1` : `error=${result.reason}`}`;
}

function returnTo(form: FormData, fallback: string): string {
  const target = value(form, "returnTo");
  return target.startsWith("/admin") || target.startsWith("/super-admin") ? target : fallback;
}

async function targetCampusKey(
  actor: NonNullable<Awaited<ReturnType<typeof getWorkspaceActor>>>,
  form: FormData,
): Promise<CampusKey> {
  const routeKey = normalizeCampusKey(campusKeyFromWorkspaceBase(actor.workspaceBase)) ?? actor.campusKey ?? null;
  if (!actor.isSuperAdmin) return actor.campusKey ?? routeKey ?? "GK";

  const explicit = normalizeCampusKey(value(form, "campusKey")) ?? normalizeCampusKey(value(form, "campus"));
  if (explicit) return explicit;

  const campusId = value(form, "campusId");
  if (campusId) {
    const owner = (await campusOwners()).find((campus) => campus.campusId === campusId);
    if (owner) return owner.key;
  }
  return routeKey ?? "GK";
}

async function inTargetCampus<T>(
  actor: NonNullable<Awaited<ReturnType<typeof getWorkspaceActor>>>,
  form: FormData,
  work: () => Promise<T>,
): Promise<T> {
  const key = await targetCampusKey(actor, form);
  return runWithCampus(key, work);
}

function selectedCampusRecords(form: FormData, name: string): Map<CampusKey, string[]> {
  return groupCampusRecordValues(form.getAll(name).map(String));
}

function bulkRedirect(
  actor: NonNullable<Awaited<ReturnType<typeof getWorkspaceActor>>>,
  form: FormData,
  fallback: string,
  succeeded: number,
  failed: number,
) {
  const target = returnTo(form, fallback);
  const separator = target.includes("?") ? "&" : "?";
  workspaceRedirect(actor, `${target}${separator}bulk=${succeeded}&bulkFailed=${failed}`);
}

export async function bulkMemberStatusAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const status = value(form, "bulkAction");
  if (!["ACTIVE", "SUSPENDED", "DEACTIVATED"].includes(status)) {
    workspaceRedirect(actor, "/admin/members?error=INVALID_STATUS");
  }
  const reason = optional(form, "reason") ?? `Bulk ${status.toLowerCase()} update`;
  let succeeded = 0;
  let failed = 0;
  for (const [campusKey, ids] of selectedCampusRecords(form, "memberId")) {
    await runWithCampus(campusKey, async () => {
      for (const id of ids) {
        const result = await setAccountStatus(actor, id, status as "ACTIVE" | "SUSPENDED" | "DEACTIVATED", reason);
        if (result.ok) succeeded += 1;
        else failed += 1;
      }
    });
  }
  revalidatePath("/admin/members");
  bulkRedirect(actor, form, "/admin/members", succeeded, failed);
}

export async function bulkAnnouncementAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const action = value(form, "bulkAction");
  if (!["publish", "archive", "delete"].includes(action)) {
    workspaceRedirect(actor, "/admin/announcements?error=INVALID_ACTION");
  }
  const reason = optional(form, "reason") ?? "Bulk announcement update";
  let succeeded = 0;
  let failed = 0;
  for (const [campusKey, ids] of selectedCampusRecords(form, "announcementId")) {
    await runWithCampus(campusKey, async () => {
      for (const id of ids) {
        const result = action === "publish"
          ? await publishAnnouncement(actor, id)
          : action === "archive"
            ? await archiveAnnouncement(actor, id)
            : await deleteAnnouncement(actor, id, reason);
        if (result.ok) succeeded += 1;
        else failed += 1;
      }
    });
  }
  revalidatePath("/admin/announcements");
  revalidatePath("/announcements");
  revalidatePath("/dashboard/announcements");
  bulkRedirect(actor, form, "/admin/announcements", succeeded, failed);
}

export async function bulkProgramAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const action = value(form, "bulkAction");
  if (!["approve", "cancel"].includes(action)) {
    workspaceRedirect(actor, "/admin/programs?error=INVALID_ACTION");
  }
  let succeeded = 0;
  let failed = 0;
  for (const [campusKey, ids] of selectedCampusRecords(form, "programId")) {
    await runWithCampus(campusKey, async () => {
      for (const id of ids) {
        const result = action === "approve"
          ? await approveProgram(actor, id, true)
          : await cancelOrPostpone(actor, id, "CANCELLED");
        if (result.ok) succeeded += 1;
        else failed += 1;
      }
    });
  }
  revalidatePath("/admin/programs");
  revalidatePath("/programs");
  revalidatePath("/dashboard/programs");
  bulkRedirect(actor, form, "/admin/programs", succeeded, failed);
}

export async function bulkUnitApplicationAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "bulkAction") === "APPROVED" ? "APPROVED" : "REJECTED";
  const reason = optional(form, "reason") ?? `Bulk application ${decision.toLowerCase()}`;
  let succeeded = 0;
  let failed = 0;
  for (const [campusKey, ids] of selectedCampusRecords(form, "unitApplicationId")) {
    await runWithCampus(campusKey, async () => {
      for (const applicationId of ids) {
        const result = await decideUnitApplication({ actor, applicationId, decision, reason });
        if (result.ok) succeeded += 1;
        else failed += 1;
      }
    });
  }
  revalidatePath("/admin/applications");
  bulkRedirect(actor, form, "/admin/applications", succeeded, failed);
}

export async function bulkFamilyApplicationAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "bulkAction") === "APPROVED" ? "APPROVED" : "REJECTED";
  const reason = optional(form, "reason") ?? `Bulk application ${decision.toLowerCase()}`;
  let succeeded = 0;
  let failed = 0;
  for (const [campusKey, ids] of selectedCampusRecords(form, "familyApplicationId")) {
    await runWithCampus(campusKey, async () => {
      for (const applicationId of ids) {
        const result = await decideFamilyApplication({ actor, applicationId, decision, reason });
        if (result.ok) succeeded += 1;
        else failed += 1;
      }
    });
  }
  revalidatePath("/admin/applications");
  bulkRedirect(actor, form, "/admin/applications", succeeded, failed);
}

export async function bulkMembershipExitAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "bulkAction") === "APPROVED" ? "APPROVED" : "DECLINED";
  const reason = optional(form, "reason") ?? `Bulk exit ${decision.toLowerCase()}`;
  let succeeded = 0;
  let failed = 0;
  for (const [campusKey, ids] of selectedCampusRecords(form, "exitRequestId")) {
    await runWithCampus(campusKey, async () => {
      for (const requestId of ids) {
        const result = await decideMembershipExit({ actor, requestId, decision, reason });
        if (result.ok) succeeded += 1;
        else failed += 1;
      }
    });
  }
  revalidatePath("/admin/applications");
  bulkRedirect(actor, form, "/admin/applications", succeeded, failed);
}

export async function decideUnitApplicationAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  const result = await inTargetCampus(actor, form, () => decideUnitApplication({
    actor,
    applicationId: value(form, "applicationId"),
    decision,
    reason: optional(form, "reason") ?? undefined,
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "decided", result));
}

export async function decideFamilyApplicationAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  const result = await inTargetCampus(actor, form, () => decideFamilyApplication({
    actor,
    applicationId: value(form, "applicationId"),
    decision,
    reason: optional(form, "reason") ?? undefined,
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "decided", result));
}

export async function decideMembershipExitAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "DECLINED";
  const result = await decideMembershipExit({
    actor,
    requestId: value(form, "requestId"),
    decision,
    reason: optional(form, "reason") ?? undefined,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/applications");
  revalidatePath("/admin/members");
  revalidatePath("/super-admin/applications");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin/applications"), "decided", result));
}

export async function updateUnitAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await inTargetCampus(actor, form, () => updateUnit(actor, unitId, {
    name: value(form, "name"),
    alias: optional(form, "alias") ?? undefined,
    headDesignation: value(form, "headDesignation"),
    description: optional(form, "description") ?? undefined,
    isActive: value(form, "isActive") === "on",
  }));
  revalidatePath(`/admin/units/${unitId}`);
  workspaceRedirect(actor, `/admin/units/${unitId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function updateFamilyAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await inTargetCampus(actor, form, () => updateFamily(actor, familyId, {
    description: optional(form, "description") ?? undefined,
    isActive: value(form, "isActive") === "on",
  }));
  revalidatePath(`/admin/families/${familyId}`);
  workspaceRedirect(actor, `/admin/families/${familyId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function assignUnitHeadAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => assignUnitHead({
    actor,
    unitId: value(form, "unitId"),
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Appointment",
    replace: value(form, "replace") === "1",
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "assigned", result));
}

export async function assignFamilyHeadAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => assignFamilyHead({
    actor,
    familyId: value(form, "familyId"),
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Appointment",
    replace: value(form, "replace") === "1",
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "assigned", result));
}

export async function assignUnitExecutiveAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await inTargetCampus(actor, form, () => assignUnitExecutive({
    actor,
    unitId,
    userId: value(form, "userId"),
    positionTitle: value(form, "positionTitle"),
    reason: value(form, "reason") || "Unit executive appointment",
  }));
  revalidatePath(`/admin/units/${unitId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/units/${unitId}`), "executive", result));
}

export async function removeUnitExecutiveAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await inTargetCampus(actor, form, () => removeUnitExecutive({
    actor,
    unitId,
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Unit executive appointment ended",
  }));
  revalidatePath(`/admin/units/${unitId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/units/${unitId}`), "executiveRemoved", result));
}

export async function assignFamilyExecutiveAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await inTargetCampus(actor, form, () => assignFamilyExecutive({
    actor,
    familyId,
    userId: value(form, "userId"),
    positionTitle: value(form, "positionTitle"),
    reason: value(form, "reason") || "Family executive appointment",
  }));
  revalidatePath(`/admin/families/${familyId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/families/${familyId}`), "executive", result));
}

export async function removeFamilyExecutiveAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await inTargetCampus(actor, form, () => removeFamilyExecutive({
    actor,
    familyId,
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Family executive appointment ended",
  }));
  revalidatePath(`/admin/families/${familyId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/families/${familyId}`), "executiveRemoved", result));
}

export async function removeUnitHeadAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => removeUnitHead({
    actor,
    unitId: value(form, "unitId"),
    reason: value(form, "reason") || "Appointment ended",
  }));
  revalidatePath("/admin/leadership");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin/leadership"), "updated", result));
}

export async function removeFamilyHeadAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => removeFamilyHead({
    actor,
    familyId: value(form, "familyId"),
    reason: value(form, "reason") || "Appointment ended",
  }));
  revalidatePath("/admin/leadership");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin/leadership"), "updated", result));
}

export async function reassignFamilyAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => reassignFamily({
    actor,
    userId: value(form, "userId"),
    familyId: value(form, "familyId"),
    reason: value(form, "reason"),
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "reassigned", result));
}

export async function setMembershipStatusAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const kind = value(form, "kind") === "family" ? "family" : "unit";
  const status = value(form, "status") as "SUSPENDED" | "REMOVED" | "ACTIVE";
  const result = await inTargetCampus(actor, form, () => setMembershipStatus({
    actor,
    kind,
    membershipId: value(form, "membershipId"),
    status,
    reason: value(form, "reason") || "Administrative change",
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "updated", result));
}


export async function addUnitMemberAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await inTargetCampus(actor, form, () => addUnitMember({
    actor,
    unitId,
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Added by unit administrator",
  }));
  revalidatePath(`/admin/units/${unitId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/units/${unitId}`), "memberAdded", result));
}

export async function addFamilyMemberAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await inTargetCampus(actor, form, () => addFamilyMember({
    actor,
    familyId,
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Added by forum administrator",
  }));
  revalidatePath(`/admin/families/${familyId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/families/${familyId}`), "memberAdded", result));
}

export async function appointUnitAnnouncementExcoAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await inTargetCampus(actor, form, () => appointUnitAnnouncementExco(actor, {
    unitId,
    userId: value(form, "userId"),
    reason: value(form, "reason") || undefined,
  }));
  revalidatePath(`/admin/units/${unitId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/units/${unitId}`), "exco", result));
}

export async function appointFamilyAnnouncementExcoAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await inTargetCampus(actor, form, () => appointFamilyAnnouncementExco(actor, {
    familyId,
    userId: value(form, "userId"),
    reason: value(form, "reason") || undefined,
  }));
  revalidatePath(`/admin/families/${familyId}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/families/${familyId}`), "exco", result));
}

export async function revokeAnnouncementExcoAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => revokeAnnouncementExco(actor, {
    assignmentId: value(form, "assignmentId"),
    reason: value(form, "reason") || "Announcement executive appointment ended",
  }));
  revalidatePath("/admin");
  workspaceRedirect(actor, withResult(returnTo(form, "/admin"), "excoRemoved", result));
}

export async function assignPositionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const campusId = value(form, "campusId");
  const result = await inTargetCampus(actor, form, () => assignCampusPosition({
    actor,
    campusId,
    positionKey: value(form, "positionKey"),
    userId: value(form, "userId"),
    notes: optional(form, "notes") ?? undefined,
    replace: value(form, "replace") === "1",
  }));
  revalidatePath("/admin");
  const campus = await prisma.campus.findUnique({ where: { id: campusId } });
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/campuses/${campus?.key.toLowerCase() ?? "gk"}`), "assigned", result));
}

export async function removePositionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const campusId = value(form, "campusId");
  const result = await inTargetCampus(actor, form, () => removeCampusPosition({
    actor,
    campusId,
    positionKey: value(form, "positionKey"),
    reason: value(form, "reason") || "Position ended",
  }));
  revalidatePath("/admin");
  const campus = await prisma.campus.findUnique({ where: { id: campusId } });
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/campuses/${campus?.key.toLowerCase() ?? "gk"}`), "updated", result));
}

export async function createProgramAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const scope = value(form, "scope") as "BOTH_CAMPUSES" | "CAMPUS" | "UNIT" | "FAMILY" | "DCG";
  const visibility = value(form, "visibility") === "PUBLIC" ? "PUBLIC" : "MEMBERS";
  const rawSessions = optional(form, "sessions");
  let sessions: Array<{
    campusKey?: "GK" | "BOSSO" | null;
    title?: string;
    startsAt: Date;
    endsAt?: Date;
    venue?: string;
    instructions?: string;
    attendanceEnabled?: boolean;
  }> | undefined;
  if (rawSessions) {
    try {
      const parsed = JSON.parse(rawSessions) as Array<Record<string, unknown>>;
      sessions = parsed.map((session) => ({
        campusKey: session.campusKey === "GK" || session.campusKey === "BOSSO" ? session.campusKey : null,
        title: typeof session.title === "string" ? session.title : undefined,
        startsAt: new Date(String(session.startsAt ?? "")),
        endsAt: session.endsAt ? new Date(String(session.endsAt)) : undefined,
        venue: typeof session.venue === "string" ? session.venue : undefined,
        instructions: typeof session.instructions === "string" ? session.instructions : undefined,
        attendanceEnabled: session.attendanceEnabled !== false,
      }));
    } catch {
      workspaceRedirect(actor, "/admin/programs?error=INVALID_SESSION");
    }
  }
  const result = await inTargetCampus(actor, form, () => createProgram(actor, {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    scope,
    audience: (optional(form, "audience") as AnnouncementAudience | null) ?? undefined,
    campusId: optional(form, "campusId") ?? undefined,
    unitId: optional(form, "unitId") ?? undefined,
    familyId: optional(form, "familyId") ?? undefined,
    dcgGroupId: optional(form, "dcgGroupId") ?? undefined,
    startsAt: optionalDateTime(form, "startsAt") ?? undefined,
    endsAt: optionalDateTime(form, "endsAt"),
    venue: optional(form, "venue") ?? undefined,
    sessions,
    attendanceEnabled: true,
    requiresRegistration: value(form, "requiresRegistration") === "on",
    capacity: optional(form, "capacity") ? Number(value(form, "capacity")) : undefined,
    visibility,
    createLinkedAnnouncement: value(form, "createLinkedAnnouncement") === "on",
    publishLinkedAnnouncement: value(form, "publishLinkedAnnouncement") === "on",
    announcementTitle: optional(form, "announcementTitle") ?? undefined,
    announcementBody: optional(form, "announcementBody") ?? undefined,
    announcementAudience: (optional(form, "announcementAudience") as AnnouncementAudience | null) ?? undefined,
  }));
  let attachmentFailures = 0;
  if (result.ok) {
    attachmentFailures = await uploadAttachments(form, actor, "PROGRAM_ATTACHMENT", {
      programId: result.programId,
      visibility: visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
    });
  }
  revalidatePath("/admin/programs");
  workspaceRedirect(actor,
    result.ok
      ? `/admin/programs/${result.programId}?created=1${result.announcementId ? "&announcement=1" : ""}${attachmentFailures ? `&attachmentFailures=${attachmentFailures}` : ""}`
      : `/admin/programs?error=${result.reason}`,
  );
}

async function uploadAttachments(
  form: FormData,
  actor: NonNullable<Awaited<ReturnType<typeof getWorkspaceActor>>>,
  category: "ANNOUNCEMENT_ATTACHMENT" | "PROGRAM_ATTACHMENT",
  target: {
    announcementId?: string;
    programId?: string;
    dcgGroupId?: string;
    campusId?: string;
    visibility: "PUBLIC" | "PRIVATE";
  },
): Promise<number> {
  const files = form.getAll("attachments").filter((entry): entry is File => entry instanceof File && entry.size > 0);
  let failures = 0;
  for (const file of files) {
    try {
      await uploadFile({
        actor,
        name: file.name,
        mimeType: file.type,
        content: Buffer.from(await file.arrayBuffer()),
        category,
        visibility: target.visibility,
        announcementId: target.announcementId,
        programId: target.programId,
        scope: {
          campusId: target.campusId ?? optional(form, "campusId"),
          unitId: optional(form, "unitId"),
          familyId: optional(form, "familyId"),
          dcgGroupId: target.dcgGroupId ?? optional(form, "dcgGroupId"),
        },
      });
    } catch {
      failures++;
    }
  }
  return failures;
}

export async function updateProgramAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const startsAt = dateTime(form, "startsAt");
  const result = await inTargetCampus(actor, form, () => updateProgram(actor, value(form, "programId"), {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    startsAt,
    endsAt: optionalDateTime(form, "endsAt"),
    venue: optional(form, "venue") ?? undefined,
    capacity: optional(form, "capacity") ? Number(value(form, "capacity")) : undefined,
    requiresRegistration: value(form, "requiresRegistration") === "on",
    visibility: value(form, "visibility") === "PUBLIC" ? "PUBLIC" : "MEMBERS",
  }));
  revalidatePath("/admin/programs");
  revalidatePath(`/admin/programs/${value(form, "programId")}`);
  workspaceRedirect(actor, `/admin/programs/${value(form, "programId")}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function approveProgramAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => approveProgram(actor, value(form, "programId"), value(form, "approve") !== "false"));
  revalidatePath("/admin/programs");
  workspaceRedirect(actor, `/admin/programs?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function cancelProgramAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const status = value(form, "status") === "POSTPONED" ? "POSTPONED" : "CANCELLED";
  const result = await inTargetCampus(actor, form, () => cancelOrPostpone(actor, value(form, "programId"), status));
  revalidatePath("/admin/programs");
  workspaceRedirect(actor, `/admin/programs?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createAnnouncementAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const audience = value(form, "audience") as AnnouncementAudience;
  const result = await inTargetCampus(actor, form, () => createAnnouncement(actor, {
    title: value(form, "title"),
    body: value(form, "body"),
    audience,
    campusId: optional(form, "campusId"),
    unitId: optional(form, "unitId"),
    familyId: optional(form, "familyId"),
    dcgGroupId: optional(form, "dcgGroupId"),
    programId: optional(form, "programId"),
    isPinned: value(form, "isPinned") === "on",
    expiresAt: optionalDateTime(form, "expiresAt") ?? null,
    publish: value(form, "publish") === "on",
  }));
  let attachmentFailures = 0;
  if (result.ok) {
    attachmentFailures = await uploadAttachments(form, actor, "ANNOUNCEMENT_ATTACHMENT", {
      announcementId: result.announcementId,
      visibility: audience === "PUBLIC" ? "PUBLIC" : "PRIVATE",
    });
  }
  revalidatePath("/admin/announcements");
  workspaceRedirect(actor,
    result.ok
      ? `/admin/announcements?created=1${attachmentFailures ? `&attachmentFailures=${attachmentFailures}` : ""}`
      : `/admin/announcements?error=${result.reason}`,
  );
}

export async function updateAnnouncementAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => updateAnnouncement(actor, value(form, "announcementId"), {
    title: value(form, "title"),
    body: value(form, "body"),
    isPinned: value(form, "isPinned") === "on",
    expiresAt: optionalDateTime(form, "expiresAt") ?? null,
  }));
  revalidatePath("/admin/announcements");
  workspaceRedirect(actor, `/admin/announcements?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function announcementStatusAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const action = value(form, "action");
  const result = action === "publish"
    ? await inTargetCampus(actor, form, () => publishAnnouncement(actor, value(form, "announcementId")))
    : await inTargetCampus(actor, form, () => archiveAnnouncement(actor, value(form, "announcementId")));
  revalidatePath("/admin/announcements");
  workspaceRedirect(actor, `/admin/announcements?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function openSessionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const windowStart = dateTime(form, "windowStart");
  const windowEnd = dateTime(form, "windowEnd");
  const programId = value(form, "programId");
  const result = await inTargetCampus(actor, form, () => openSession({
    actor,
    programId,
    programSessionId: optional(form, "programSessionId") ?? undefined,
    campusId: optional(form, "campusId") ?? undefined,
    windowStart,
    windowEnd,
    title: optional(form, "title") ?? undefined,
  }));
  revalidatePath("/admin/attendance");
  revalidatePath(`/admin/programs/${programId}`);
  if (!result.ok) {
    workspaceRedirect(actor, `${value(form, "returnTo") === "program" ? `/admin/programs/${programId}` : "/admin/attendance"}?error=${result.reason}`);
  }
  if (value(form, "returnTo") === "program") workspaceRedirect(actor, `/admin/programs/${programId}?session=${result.sessionId}`);
  workspaceRedirect(actor, `/admin/attendance/${result.sessionId}`);
}

export async function closeSessionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const sessionId = value(form, "sessionId");
  const result = await inTargetCampus(actor, form, () => closeSession(actor, sessionId));
  revalidatePath("/admin/attendance");
  revalidatePath(`/admin/programs/${value(form, "programId")}`);
  workspaceRedirect(actor, withResult(returnTo(form, `/admin/attendance/${sessionId}`), "closed", result));
}

export async function markAttendanceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => markManually({
    actor,
    sessionId: value(form, "sessionId"),
    userId: value(form, "userId"),
  }));
  revalidatePath(`/admin/attendance/${value(form, "sessionId")}`);
  workspaceRedirect(actor, `/admin/attendance/${value(form, "sessionId")}?${result.ok ? "marked=1" : `error=${result.reason}`}`);
}

export async function bulkMarkAttendanceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const sessionId = value(form, "sessionId");
  const memberIds = [...new Set(form.getAll("memberId").map((item) => String(item)).filter(Boolean))];
  let succeeded = 0;
  let failed = 0;
  await inTargetCampus(actor, form, async () => {
    for (const userId of memberIds) {
      const result = await markManually({ actor, sessionId, userId });
      if (result.ok) succeeded += 1;
      else failed += 1;
    }
  });
  revalidatePath(`/admin/attendance/${sessionId}`);
  bulkRedirect(actor, form, `/admin/attendance/${sessionId}`, succeeded, failed);
}

export async function correctAttendanceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => correctRecord({
    actor,
    recordId: value(form, "recordId"),
    newStatus: value(form, "newStatus") || "EXCUSED",
    reason: value(form, "reason"),
  }));
  revalidatePath(`/admin/attendance/${value(form, "sessionId")}`);
  workspaceRedirect(actor, `/admin/attendance/${value(form, "sessionId")}?${result.ok ? "corrected=1" : `error=${result.reason}`}`);
}

export async function reopenSessionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const sessionId = value(form, "sessionId");
  const result = await inTargetCampus(actor, form, () => reopenSession(actor, sessionId));
  revalidatePath(`/admin/attendance/${sessionId}`);
  revalidatePath(`/admin/programs/${value(form, "programId")}`);
  const target = returnTo(form, `/admin/attendance/${sessionId}`);
  workspaceRedirect(actor, `${target}${target.includes("?") ? "&" : "?"}${result.ok ? "reopened=1" : `error=${result.reason}`}`);
}

export async function retryCleanupAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  const ids = form.getAll("jobId").map(String).filter(Boolean);
  const explicitCampus = normalizeCampusKey(value(form, "campusKey"));
  const result = await runWithCampus(explicitCampus ?? "GK", () => retryAssetDeletionJobs(actor, ids.length ? ids : undefined));
  revalidatePath("/super-admin/system/cleanup");
  revalidatePath("/super-admin/system/storage");
  workspaceRedirect(actor,
    `/super-admin/system/cleanup?${result.ok ? `retried=${result.result.succeeded}&failed=${result.result.failed}` : `error=${result.reason}`}`,
  );
}

export async function retryEmailAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  const recordId = value(form, "recordId");
  const explicitCampus = normalizeCampusKey(value(form, "campusKey"));
  const outcome = await runWithCampus(explicitCampus ?? "GK", async () => {
    const result = await retryEmailDelivery(actor, recordId);
    if (result.ok) {
      await recordAudit({
        ...actorAuditFields(actor),
        action: "email.retry",
        entityType: "EmailDeliveryRecord",
        entityId: recordId,
        after: { status: result.status },
      });
    }
    return result;
  });
  revalidatePath("/super-admin/system/email");
  workspaceRedirect(actor, `/super-admin/system/email?${outcome?.ok ? "retried=1" : `error=${outcome && !outcome.ok ? outcome.reason : "NOT_FOUND"}`}`);
}

export async function deleteStoredFileAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const fileId = value(form, "fileId");
  const explicitCampus = normalizeCampusKey(value(form, "campusKey"));
  let result: Awaited<ReturnType<typeof deleteFile>> | null = null;
  result = await runWithCampus(explicitCampus ?? "GK", () => deleteFile(actor, fileId));
  const target = optional(form, "returnTo") ?? (actor.isSuperAdmin ? "/super-admin/system/storage" : `${actor.workspaceBase ?? "/admin"}/programs`);
  revalidatePath(target);
  workspaceRedirect(actor, `${target}?${result?.ok ? "deleted=1" : `error=${result && !result.ok ? result.reason : "NOT_FOUND"}`}`);
}

export async function reviewServiceRequestAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const requestId = value(form, "requestId");
  const campusKey = normalizeCampusKey(value(form, "campusKey"));
  const result = await reviewServiceRequest({
    actor,
    requestId,
    status: value(form, "status") as ServiceStatus,
    note: optional(form, "note") ?? undefined,
    campusKey,
  });
  revalidatePath("/admin/services");
  revalidatePath(`/admin/services/${requestId}`);
  workspaceRedirect(actor, withResult(returnTo(form, "/admin/services"), "updated", result));
}

export async function createDcgGroupAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => createDcgGroup(actor, {
    campusId: value(form, "campusId"),
    name: value(form, "name"),
    locationName: optional(form, "location") ?? undefined,
    cellType: (optional(form, "cellType") as "ON_CAMPUS" | "OFF_CAMPUS" | null) ?? undefined,
    genderComposition: (optional(form, "genderComposition") as "MALE_ONLY" | "FEMALE_ONLY" | "MIXED" | null) ?? undefined,
    meetingSchedule: optional(form, "meetingSchedule") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  workspaceRedirect(actor, `/admin/dcg?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function updateDcgGroupAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => updateDcgGroup(actor, groupId, {
    name: value(form, "name"),
    locationName: optional(form, "location") ?? undefined,
    cellType: (optional(form, "cellType") as "ON_CAMPUS" | "OFF_CAMPUS" | null) ?? undefined,
    genderComposition: (optional(form, "genderComposition") as "MALE_ONLY" | "FEMALE_ONLY" | "MIXED" | null) ?? undefined,
    meetingSchedule: optional(form, "meetingSchedule") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  workspaceRedirect(actor, `/admin/dcg?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function deleteDcgGroupAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => deleteDcgGroup(actor, value(form, "groupId"), value(form, "reason")));
  revalidatePath("/admin/dcg");
  workspaceRedirect(actor, `/admin/dcg?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function setDcgGroupActiveAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const active = value(form, "active") === "true";
  const result = await inTargetCampus(actor, form, () => setDcgGroupActive(actor, groupId, active));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function assignDcgFacilitatorAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => assignDcgFacilitator({
    actor,
    groupId,
    userId: value(form, "userId"),
    notes: optional(form, "notes") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function removeDcgFacilitatorAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => removeDcgFacilitator(actor, groupId));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function addDcgMemberAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => addDcgMember({ actor, groupId, userId: value(form, "userId") }));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function decideDcgMembershipAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const status = value(form, "status") === "REJECTED" ? "REJECTED" : "ACTIVE";
  const result = await inTargetCampus(actor, form, () => decideDcgMembership({
    actor,
    membershipId: value(form, "membershipId"),
    status,
    note: optional(form, "note") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function removeDcgMemberAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => removeDcgMember(actor, value(form, "membershipId")));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createDcgMeetingAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => createDcgMeeting(actor, groupId, {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    startsAt: dateTime(form, "startsAt"),
    endsAt: optionalDateTime(form, "endsAt"),
    venue: optional(form, "venue") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function updateDcgMeetingAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => updateDcgMeeting(actor, value(form, "programId"), {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    startsAt: dateTime(form, "startsAt"),
    endsAt: optionalDateTime(form, "endsAt"),
    venue: optional(form, "venue") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function cancelDcgMeetingAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = value(form, "groupId");
  const result = await inTargetCampus(actor, form, () => cancelDcgMeeting(actor, value(form, "programId")));
  revalidatePath("/admin/dcg");
  revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `/admin/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createDcgAnnouncementAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = optional(form, "groupId");
  const result = await inTargetCampus(actor, form, () => createDcgAnnouncement(actor, {
    title: value(form, "title"),
    body: value(form, "body"),
    groupId,
    isPinned: value(form, "isPinned") === "on",
    expiresAt: optionalDateTime(form, "expiresAt") ?? null,
    publish: true,
  }));
  let attachmentFailures = 0;
  if (result.ok) {
    attachmentFailures = await uploadAttachments(form, actor, "ANNOUNCEMENT_ATTACHMENT", {
      announcementId: result.announcementId,
      dcgGroupId: groupId ?? undefined,
      visibility: "PRIVATE",
    });
  }
  revalidatePath("/admin/dcg");
  revalidatePath("/admin/dcg/content");
  if (groupId) revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(
    actor,
    `${groupId ? `/admin/dcg/${groupId}` : "/admin/dcg/content"}?${result.ok ? `created=1${attachmentFailures ? `&attachmentFailures=${attachmentFailures}` : ""}` : `error=${result.reason}`}`,
  );
}

export async function uploadDcgResourceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = optional(form, "groupId");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    workspaceRedirect(actor, `${groupId ? `/admin/dcg/${groupId}` : "/admin/dcg/content"}?error=NO_FILE`);
  }
  const result = await inTargetCampus(actor, form, async () => uploadDcgResource({
    actor,
    groupId,
    name: file.name,
    mimeType: file.type,
    content: Buffer.from(await file.arrayBuffer()),
    title: optional(form, "title") ?? undefined,
    description: optional(form, "description") ?? undefined,
    category: optional(form, "category") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  revalidatePath("/admin/dcg/content");
  if (groupId) revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `${groupId ? `/admin/dcg/${groupId}` : "/admin/dcg/content"}?${result.ok ? "uploaded=1" : `error=${result.reason}`}`);
}

export async function updateDcgResourceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = optional(form, "groupId");
  const result = await inTargetCampus(actor, form, () => updateDcgResource(actor, value(form, "fileId"), {
    title: optional(form, "title") ?? undefined,
    description: optional(form, "description") ?? undefined,
    category: optional(form, "category") ?? undefined,
  }));
  revalidatePath("/admin/dcg");
  revalidatePath("/admin/dcg/content");
  if (groupId) revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `${groupId ? `/admin/dcg/${groupId}` : "/admin/dcg/content"}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function deleteDcgResourceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const groupId = optional(form, "groupId");
  const result = await inTargetCampus(actor, form, () => deleteDcgResource(actor, value(form, "fileId")));
  revalidatePath("/admin/dcg");
  revalidatePath("/admin/dcg/content");
  if (groupId) revalidatePath(`/admin/dcg/${groupId}`);
  workspaceRedirect(actor, `${groupId ? `/admin/dcg/${groupId}` : "/admin/dcg/content"}?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function deleteUnitAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await inTargetCampus(actor, form, () => deleteUnit(actor, unitId, value(form, "reason")));
  revalidatePath("/admin/units");
  revalidatePath(`/admin/units/${unitId}`);
  workspaceRedirect(actor, `/admin/units?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function deleteFamilyAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await inTargetCampus(actor, form, () => deleteFamily(actor, familyId, value(form, "reason")));
  revalidatePath("/admin/families");
  revalidatePath(`/admin/families/${familyId}`);
  workspaceRedirect(actor, `/admin/families?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function deleteAnnouncementAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => deleteAnnouncement(actor, value(form, "announcementId"), value(form, "reason")));
  revalidatePath("/admin/announcements");
  revalidatePath("/announcements");
  revalidatePath("/dashboard/announcements");
  workspaceRedirect(actor, `/admin/announcements?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function deleteProgramAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const programId = value(form, "programId");
  const result = await inTargetCampus(actor, form, () => deleteProgram(actor, programId, value(form, "reason")));
  revalidatePath("/admin/programs");
  revalidatePath(`/admin/programs/${programId}`);
  revalidatePath("/programs");
  revalidatePath("/dashboard/programs");
  workspaceRedirect(actor, `/admin/programs?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function deleteMemberAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => deleteMemberPermanently(actor, value(form, "userId"), value(form, "reason")));
  revalidatePath("/admin/members");
  const cleanupPending = result.ok && (result.cleanup?.failed ?? 0) > 0;
  workspaceRedirect(
    actor,
    `/admin/members?${result.ok ? `deleted=1${cleanupPending ? "&cleanup=pending" : ""}` : `error=${result.reason}`}`,
  );
}

export async function setAccountStatusAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await inTargetCampus(actor, form, () => setAccountStatus(
    actor,
    value(form, "userId"),
    value(form, "status") as "ACTIVE" | "SUSPENDED" | "GRADUATED" | "DEACTIVATED",
    value(form, "reason") || "Administrative action",
  ));
  revalidatePath("/admin/members");
  workspaceRedirect(actor, `/admin/members?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

/**
 * Campus transfer: rewrites the member's campus on the same identity row.
 * Never creates a second member record — see transferMemberCampus.
 */
export async function transferMemberCampusAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const campusKey = value(form, "campusKey");
  const result = await transferMemberCampus(actor, userId, campusKey, optional(form, "reason"));
  revalidatePath("/admin/members");
  revalidatePath("/super-admin/members");
  if (result.ok) {
    revalidatePath(`/admin/members/${userId}`);
    revalidatePath(`/super-admin/members/${userId}`);
  }
  workspaceRedirect(
    actor,
    `/admin/members/${userId}?${result.ok ? (result.changed ? "transferred=1" : "updated=1") : `error=${result.reason}`}`,
  );
}

export async function storageUsageAction() {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  if (!can(actor, "system:manage")) workspaceRedirect(actor, "/super-admin/system?storage=FORBIDDEN");
  let message = "recorded";
  try {
    await recordStorageUsage();
  } catch (error) {
    message = String((error as Error).message).slice(0, 40);
  }
  revalidatePath("/super-admin/system");
  workspaceRedirect(actor, `/super-admin/system?storage=${encodeURIComponent(message)}`);
}

export async function reconcileFybAction() {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const results = [await reconcileFybCordDesignations(actor)];
  const ok = results.filter((result) => result.ok);
  revalidatePath(actor.isSuperAdmin ? "/super-admin" : "/admin");
  workspaceRedirect(actor, `${actor.isSuperAdmin ? "/super-admin/system/maintenance" : "/admin/leadership"}?${ok.length ? "reconciled=1" : `error=${results[0]?.ok ? "UNKNOWN" : results[0]?.reason ?? "UNKNOWN"}`}`);
}

export async function bulkCleanupAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");

  const selectAll = value(form, "selectAll") === "1";
  const datasets = selectAll
    ? [...BULK_CLEANUP_DATASETS]
    : (form.getAll("dataset").map((item) => String(item)) as BulkCleanupDataset[]);
  const campus = value(form, "campus");
  const from = value(form, "from");
  const to = value(form, "to");
  const result = await performBulkCleanupAcrossCampuses(actor, {
    datasets,
    filters: { campusKey: campus, from, to },
    reason: value(form, "reason"),
    confirmation: value(form, "confirmation"),
  });

  const params = new URLSearchParams();
  if (campus) params.set("campus", campus);
  if (from) params.set("from", from);
  if (to) params.set("to", to);

  if (!result.ok) {
    params.set("error", result.reason);
    workspaceRedirect(actor, `/super-admin/system/data-cleanup?${params.toString()}`);
  }

  revalidatePath("/super-admin");
  revalidatePath("/super-admin/system");
  revalidatePath("/super-admin/system/data-cleanup");
  revalidatePath("/super-admin/members");
  revalidatePath("/super-admin/programs");
  revalidatePath("/super-admin/announcements");
  revalidatePath("/super-admin/dcg");
  revalidatePath("/super-admin/audit");

  const deleted = Object.entries(result.deleted)
    .filter(([, count]) => count > 0)
    .map(([key, count]) =>
      key === "files"
        ? `${count} file${count === 1 ? "" : "s"} queued`
        : key === "email"
          ? `${count} email record${count === 1 ? "" : "s"}`
          : `${count} ${key.replace(/([A-Z])/g, " $1").toLowerCase()}`,
    )
    .join(", ");
  const linked = [
    result.related.programs ? `${result.related.programs} linked program${result.related.programs === 1 ? "" : "s"}` : "",
    result.related.announcements
      ? `${result.related.announcements} linked announcement${result.related.announcements === 1 ? "" : "s"}`
      : "",
  ].filter(Boolean).join(", ");
  const storage = result.storage
    ? ` Storage: ${result.storage.succeeded} confirmed, ${result.storage.failed} failed, ${result.storage.remaining} remaining.`
    : "";
  const summary = `Bulk cleanup completed. ${deleted || "No records matched"}.${linked ? ` Also removed ${linked}.` : ""}${storage}`;
  params.set("done", summary);
  workspaceRedirect(actor, `/super-admin/system/data-cleanup?${params.toString()}`);
}

async function quickCleanup(
  actor: Awaited<ReturnType<typeof getSuperAdminActor>>,
  dataset: BulkCleanupDataset,
  form: FormData,
  redirectTo: string,
) {
  if (!actor) redirect("/super-admin/login");
  const result = await performBulkCleanupAcrossCampuses(actor, {
    datasets: [dataset],
    filters: {},
    reason: value(form, "reason"),
    confirmation: value(form, "confirmation"),
  });
  revalidatePath(redirectTo);
  workspaceRedirect(actor, `${redirectTo}?${result.ok ? "cleared=1" : `clearError=${result.reason}`}`);
}

export async function clearAuditLogsAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  const rawIds = form.getAll("auditId").map((item) => String(item)).filter(Boolean);
  const byCampus = new Map<CampusKey, string[]>();
  const unscoped: string[] = [];
  for (const raw of rawIds) {
    const match = /^(GK|BOSSO):(.+)$/i.exec(raw);
    const key = normalizeCampusKey(match?.[1]);
    if (key && match?.[2]) byCampus.set(key, [...(byCampus.get(key) ?? []), match[2]]);
    else unscoped.push(raw);
  }

  const base = {
    datasets: ["auditLogs"],
    reason: value(form, "reason"),
    confirmation: value(form, "confirmation"),
  };

  if (byCampus.size > 0 || unscoped.length > 0) {
    const results = await Promise.all([
      ...[...byCampus].map(([campusKey, auditIds]) =>
        performBulkCleanupAcrossCampuses(actor, { ...base, filters: { campusKey, auditIds } }),
      ),
      ...(unscoped.length > 0
        ? [performBulkCleanupAcrossCampuses(actor, {
            ...base,
            filters: { from: value(form, "from"), to: value(form, "to"), auditIds: unscoped },
          })]
        : []),
    ]);
    const failed = results.find((result) => !result.ok);
    if (failed && !failed.ok) workspaceRedirect(actor, `/super-admin/audit?clearError=${failed.reason}`);
    const deleted = results.reduce((total, result) => total + (result.ok ? result.deleted.auditLogs : 0), 0);
    revalidatePath("/super-admin/audit");
    workspaceRedirect(actor, `/super-admin/audit?cleared=1&deleted=${deleted}`);
  }

  const result = await performBulkCleanupAcrossCampuses(actor, {
    ...base,
    filters: {
      from: value(form, "from"),
      to: value(form, "to"),
    },
  });
  revalidatePath("/super-admin/audit");
  if (!result.ok) workspaceRedirect(actor, `/super-admin/audit?clearError=${result.reason}`);
  workspaceRedirect(actor, `/super-admin/audit?cleared=1&deleted=${result.deleted.auditLogs}`);
}

export async function clearEmailRecordsAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  await quickCleanup(actor, "email", form, "/super-admin/system/email");
}

function adminNotificationContext(value: FormDataEntryValue | null): "MEMBER" | "ADMIN" {
  return value === "ADMIN" ? "ADMIN" : "MEMBER";
}

export async function markAdminNotificationReadSilentAction(notificationId: string, context: "MEMBER" | "ADMIN" = "MEMBER", campusKey?: CampusKey | null) {
  const actor = await getWorkspaceActor();
  if (!actor) return { ok: false as const };
  const { markNotificationRead } = await import("@/modules/notifications/services/notification-inbox.service");
  const result = await markNotificationRead(actor, notificationId, context, campusKey);
  if (result.updated > 0) {
    revalidatePath("/admin/notifications");
    revalidatePath("/super-admin/system/notifications");
  }
  return { ok: true as const, updated: result.updated };
}

export async function markAdminNotificationUnreadSilentAction(notificationId: string, context: "MEMBER" | "ADMIN" = "MEMBER", campusKey?: CampusKey | null) {
  const actor = await getWorkspaceActor();
  if (!actor) return { ok: false as const };
  const { markNotificationUnread } = await import("@/modules/notifications/services/notification-inbox.service");
  const result = await markNotificationUnread(actor, notificationId, context, campusKey);
  if (result.updated > 0) {
    revalidatePath("/admin/notifications");
    revalidatePath("/super-admin/system/notifications");
  }
  return { ok: true as const, updated: result.updated };
}

export async function markAllAdminNotificationsReadAction(formData?: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const context = adminNotificationContext(formData?.get("context") ?? null);
  const returnToRaw = String(formData?.get("returnTo") ?? "").trim();
  const returnTo = returnToRaw.startsWith("/admin") || returnToRaw.startsWith("/super-admin")
    ? returnToRaw
    : actor.workspaceBase
      ? `${actor.workspaceBase}/notifications`
      : "/admin/notifications";
  const { markAllNotificationsRead } = await import("@/modules/notifications/services/notification-inbox.service");
  await markAllNotificationsRead(actor, context);
  revalidatePath("/admin/notifications");
  revalidatePath("/super-admin/system/notifications");
  redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}updated=1`);
}

export async function clearNotificationsAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  await quickCleanup(actor, "notifications", form, "/super-admin/system/notifications");
}

export async function grantRoleAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  const { grantRole } = await import("@/modules/system/system.service");
  const payload = {
    userId: value(form, "userId"),
    roleKey: value(form, "roleKey") as never,
    scopeType: value(form, "scopeType") as never,
    campusId: optional(form, "campusId"),
    unitId: optional(form, "unitId"),
    familyId: optional(form, "familyId"),
    dcgGroupId: optional(form, "dcgGroupId"),
    genderScope: optional(form, "genderScope") as "MALE" | "FEMALE" | null,
  };
  const result = await grantRole(actor, payload);
  revalidatePath("/super-admin/system");
  workspaceRedirect(actor, `/super-admin/system?${result?.ok ? "granted=1" : `error=${result && !result.ok ? result.reason : "NOT_FOUND"}`}`);
}

export async function revokeRoleAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  const { revokeRole } = await import("@/modules/system/system.service");
  const assignmentId = value(form, "assignmentId");
  const reason = value(form, "reason") || "Revoked by administrator";
  const explicitCampus = normalizeCampusKey(value(form, "campusKey"));
  const result = await runWithCampus(explicitCampus ?? "GK", () => revokeRole(actor, assignmentId, reason));
  revalidatePath("/super-admin/system");
  revalidatePath("/super-admin/system/roles");
  revalidatePath("/super-admin/system/access");
  workspaceRedirect(actor, `${returnTo(form, "/super-admin/system")}?${result?.ok ? "revoked=1" : `error=${result && !result.ok ? result.reason : "NOT_FOUND"}`}`);
}


export async function bulkRevokeRoleAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  const { revokeRole } = await import("@/modules/system/system.service");
  const allSelections = [...new Set(form.getAll("roleAssignmentId").map(String).filter(Boolean))];
  const selections = allSelections.slice(0, 100);
  let changed = 0;
  let failed = Math.max(0, allSelections.length - selections.length);

  for (const selection of selections) {
    const [campusKeyRaw, assignmentId] = selection.split(":");
    if (!assignmentId) {
      failed += 1;
      continue;
    }
    const campusKey = normalizeCampusKey(campusKeyRaw) ?? "GK";
    const result = await runWithCampus(campusKey, () => revokeRole(actor, assignmentId, "Administrative assignment removed"));
    if (result.ok) changed += 1;
    else failed += 1;
  }

  revalidatePath("/super-admin/system");
  revalidatePath("/super-admin/system/roles");
  revalidatePath("/super-admin/system/access");
  workspaceRedirect(actor, `${returnTo(form, "/super-admin/system/roles")}?bulk=${changed}&bulkFailed=${failed}`);
}

export async function acknowledgeAlertAction(form: FormData) {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  if (!can(actor, "system:manage")) workspaceRedirect(actor, "/super-admin/system/alerts?error=FORBIDDEN");
  const alertId = value(form, "alertId");
  const explicitCampus = normalizeCampusKey(value(form, "campusKey"));
  const alert = await prisma.adminAlert.findUnique({ where: { id: alertId }, select: { category: true } });
  if (alert) {
    await runWithCampus(explicitCampus ?? "GK", async () => {
      await prisma.adminAlert.update({ where: { id: alertId }, data: { acknowledgedAt: new Date() } });
      await recordAudit({ ...actorAuditFields(actor), action: "system.alert.acknowledge", entityType: "AdminAlert", entityId: alertId, before: { category: alert.category } });
    });
  }
  if (!alert) workspaceRedirect(actor, "/super-admin/system/alerts?error=NOT_FOUND");
  revalidatePath("/super-admin/system/alerts");
  workspaceRedirect(actor, "/super-admin/system/alerts?updated=1");
}

export async function reviewAccountDeletionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  const result = await reviewAccountDeletionRequest({
    actor,
    requestId: value(form, "requestId"),
    decision,
    note: optional(form, "note") ?? undefined,
    campusKey: normalizeCampusKey(value(form, "campusKey")),
  });
  revalidatePath("/admin/account-deletion-requests");
  const cleanupPending = result.ok && (result.cleanup?.failed ?? 0) > 0;
  workspaceRedirect(
    actor,
    `/admin/account-deletion-requests?${result.ok ? `decided=1${cleanupPending ? "&cleanup=pending" : ""}` : `error=${result.reason}`}`,
  );
}


export async function assignAdministrativePositionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const result = await inTargetCampus(actor, form, () => assignAdministrativePosition(actor, {
    userId,
    positionKey: value(form, "positionKey"),
    reason: optional(form, "reason") ?? undefined,
  }));
  revalidatePath(`/admin/members/${userId}`);
  workspaceRedirect(actor, `/admin/members/${userId}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function removeAssistantCordAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const result = await inTargetCampus(actor, form, () => removeAssistantCord({
    actor,
    campusId: value(form, "campusId"),
    userId,
    category: value(form, "category") as "ASSISTANT_BROTHERS_CORD" | "ASSISTANT_SISTERS_CORD",
    reason: value(form, "reason") || "Assistant Cord appointment ended",
  }));
  revalidatePath(`/admin/members/${userId}`);
  workspaceRedirect(actor, `/admin/members/${userId}?${result.ok ? "revoked=1" : `error=${result.reason}`}`);
}

export async function revokeAdministrativeAssignmentAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const result = await inTargetCampus(actor, form, () => revokeAdministrativeAssignment(actor, {
    assignmentId: value(form, "assignmentId"),
    reason: value(form, "reason") || "Administrative assignment ended",
  }));
  revalidatePath(`/admin/members/${userId}`);
  workspaceRedirect(actor, `/admin/members/${userId}?${result.ok ? "revoked=1" : `error=${result.reason}`}`);
}

export async function promoteForumAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");

  const campusKey = value(form, "campusKey");
  const fromLevel = value(form, "fromLevel");
  const toLevel = value(form, "toLevel");
  const familyId = value(form, "familyId") || null;
  const query = new URLSearchParams({ campus: campusKey, from: fromLevel, to: toLevel });
  if (familyId) query.set("family", familyId);
  const result = await promoteForums(actor, {
    campusKey,
    fromLevel,
    toLevel,
    familyId,
    reason: value(form, "reason"),
    confirmation: value(form, "confirmation"),
  });

  if (!result.ok) {
    query.set("error", result.reason);
    workspaceRedirect(actor, `/admin/forum-promotion?${query.toString()}`);
  }

  revalidatePath("/admin/forum-promotion");
  revalidatePath("/admin/members");
  revalidatePath("/admin/families");
  query.set("promoted", String(result.promoted));
  query.set("skipped", String(result.skipped));
  query.set("forums", result.families.map((forum) => forum.name).join(", "));
  if (result.incomingForumCreated) query.set("incoming", "1");
  workspaceRedirect(actor, `/admin/forum-promotion?${query.toString()}`);
}

export async function issueTrainingCompletionAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");

  const completedAtRaw = value(form, "completedAt");
  const result = await inTargetCampus(actor, form, () => issueTrainingCompletion(actor, {
    userId: value(form, "userId"),
    programId: optional(form, "programId"),
    title: value(form, "title"),
    completedAt: completedAtRaw ? new Date(`${completedAtRaw}T12:00:00`) : undefined,
    notes: optional(form, "notes"),
  }));

  if (!result.ok) workspaceRedirect(actor, `/admin/training?error=${encodeURIComponent(result.reason)}`);
  revalidatePath("/admin/training");
  revalidatePath("/dashboard/certificates");
  workspaceRedirect(actor, `/admin/training?issued=${encodeURIComponent(result.certificateCode)}`);
}

export async function regenerateBirthdayFlyerAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const occurrenceId = value(form, "occurrenceId");
  const result = await regenerateBirthdayFlyer(actor, occurrenceId);
  revalidatePath("/admin/birthdays");
  revalidatePath("/super-admin/birthdays");
  revalidatePath("/birthdays");
  revalidatePath("/dashboard");
  workspaceRedirect(actor, `${returnTo(form, "/admin/birthdays")}?${result.ok ? "flyer=ready" : `error=${result.reason}`}`);
}

export async function generateBirthdayFlyerForMemberAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const result = await generateBirthdayFlyerForMember(actor, userId);
  revalidatePath("/admin/birthdays");
  revalidatePath("/super-admin/birthdays");
  revalidatePath("/birthdays");
  revalidatePath("/dashboard");
  workspaceRedirect(actor, `${returnTo(form, "/admin/birthdays")}?${result.ok ? "flyer=ready" : `error=${result.reason}`}`);
}

export async function setBirthdayPublicationAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const isPublic = value(form, "publication") === "public";
  const result = await setBirthdayPublication(actor, userId, isPublic, optional(form, "reason"));
  revalidatePath("/admin/birthdays");
  revalidatePath("/super-admin/birthdays");
  revalidatePath("/birthdays");
  workspaceRedirect(actor, `${returnTo(form, "/admin/birthdays")}?${result.ok ? "publication=updated" : `error=${result.reason}`}`);
}

export async function excludeBirthdayOccurrenceAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const occurrenceId = value(form, "occurrenceId");
  const excluded = value(form, "excluded") === "true";
  const result = await setBirthdayOccurrenceExclusion(actor, occurrenceId, excluded, optional(form, "reason"));
  revalidatePath("/admin/birthdays");
  revalidatePath("/super-admin/birthdays");
  revalidatePath("/birthdays");
  workspaceRedirect(actor, `${returnTo(form, "/admin/birthdays")}?${result.ok ? "visibility=updated" : `error=${result.reason}`}`);
}

export async function bulkBirthdayAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const bulkAction = value(form, "bulkAction");
  const allSelections = [...new Set(form.getAll("birthdayId").map(String).filter(Boolean))];
  const selections = allSelections.slice(0, 100);
  let changed = 0;
  let failed = Math.max(0, allSelections.length - selections.length);

  for (const selection of selections) {
    const [, userId, occurrenceId] = selection.split(":");
    if (!userId) {
      failed += 1;
      continue;
    }
    let result: { ok: boolean; reason?: string } | null = null;
    if (bulkAction === "generate") {
      result = await generateBirthdayFlyerForMember(actor, userId);
    } else if (bulkAction === "publish") {
      result = await setBirthdayPublication(actor, userId, true);
    } else if (bulkAction === "unpublish") {
      result = await setBirthdayPublication(actor, userId, false);
    } else if (bulkAction === "exclude" || bulkAction === "restore") {
      if (!occurrenceId) {
        failed += 1;
        continue;
      }
      result = await setBirthdayOccurrenceExclusion(
        actor,
        occurrenceId,
        bulkAction === "exclude",
        bulkAction === "exclude" ? "Bulk administrative visibility control" : null,
      );
    }
    if (result?.ok) changed += 1;
    else failed += 1;
  }

  revalidatePath("/admin/birthdays");
  revalidatePath("/super-admin/birthdays");
  revalidatePath("/birthdays");
  revalidatePath("/dashboard");
  workspaceRedirect(actor, `${returnTo(form, "/admin/birthdays")}?bulk=${changed}&bulkFailed=${failed}`);
}

export async function saveBirthdayTemplateAction(form: FormData) {
  const actor = await getWorkspaceActor();
  if (!actor) redirect("/admin/login");
  const result = await saveBirthdayTemplate(actor, {
    eyebrow: value(form, "eyebrow"),
    greeting: value(form, "greeting"),
    message: value(form, "message"),
    footer: value(form, "footer"),
    accent: value(form, "accent"),
    chapter: value(form, "chapter"),
  });
  revalidatePath("/admin/birthdays/template");
  revalidatePath("/super-admin/birthdays/template");
  workspaceRedirect(actor, `${returnTo(form, "/admin/birthdays/template")}?${result.ok ? `saved=1&version=${result.version}` : `error=${result.reason}`}`);
}
