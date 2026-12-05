"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminActor } from "@/lib/auth/admin-server";
import { can } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import {
  assignFamilyHead,
  assignUnitHead,
  decideFamilyApplication,
  decideUnitApplication,
  reassignFamily,
  setMembershipStatus,
} from "@/modules/membership/membership.service";
import { assignCampusPosition, removeCampusPosition } from "@/modules/leadership/leadership.service";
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
} from "@/modules/attendance/attendance.service";
import { reviewServiceRequest } from "@/modules/services/service-requests.service";
import { createDcgGroup, updateDcgGroup } from "@/modules/dcg/dcg.service";
import { updateFamily, updateUnit } from "@/modules/organization/organization.service";
import { setAccountStatus } from "@/modules/members/member.service";
import { reviewAccountDeletionRequest } from "@/modules/members/account-deletion.service";
import { recordStorageUsage } from "@/modules/files/files.service";
import { recordAudit } from "@/modules/audit/audit.service";
import { actorAuditFields } from "@/lib/rbac/actor";
import { reconcileFybCordDesignations } from "@/modules/leadership/leadership.service";
import {
  assignAdministrativePosition,
  revokeAdministrativeAssignment,
} from "@/modules/administration/administrative-assignments.service";
import type { ServiceStatus } from "@/modules/services/service-requests.rules";
import type { AnnouncementAudience } from "@/modules/announcements/announcement.rules";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function optional(form: FormData, key: string): string | null {
  const raw = value(form, key);
  return raw.length > 0 ? raw : null;
}

function returnTo(form: FormData, fallback: string): string {
  const target = value(form, "returnTo");
  return target.startsWith("/admin") ? target : fallback;
}

export async function decideUnitApplicationAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  const result = await decideUnitApplication({
    actor,
    applicationId: value(form, "applicationId"),
    decision,
    reason: optional(form, "reason") ?? undefined,
  });
  revalidatePath("/admin");
  redirect(`${returnTo(form, "/admin")}?${result.ok ? "decided=1" : `error=${result.reason}`}`);
}

export async function decideFamilyApplicationAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  const result = await decideFamilyApplication({
    actor,
    applicationId: value(form, "applicationId"),
    decision,
    reason: optional(form, "reason") ?? undefined,
  });
  revalidatePath("/admin");
  redirect(`${returnTo(form, "/admin")}?${result.ok ? "decided=1" : `error=${result.reason}`}`);
}

export async function updateUnitAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const unitId = value(form, "unitId");
  const result = await updateUnit(actor, unitId, {
    name: value(form, "name"),
    alias: optional(form, "alias") ?? undefined,
    headDesignation: value(form, "headDesignation"),
    description: optional(form, "description") ?? undefined,
    isActive: value(form, "isActive") === "on",
  });
  revalidatePath(`/admin/units/${unitId}`);
  redirect(`/admin/units/${unitId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function updateFamilyAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const familyId = value(form, "familyId");
  const result = await updateFamily(actor, familyId, {
    description: optional(form, "description") ?? undefined,
    isActive: value(form, "isActive") === "on",
  });
  revalidatePath(`/admin/families/${familyId}`);
  redirect(`/admin/families/${familyId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function assignUnitHeadAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await assignUnitHead({
    actor,
    unitId: value(form, "unitId"),
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Appointment",
  });
  revalidatePath("/admin");
  redirect(`${returnTo(form, "/admin")}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function assignFamilyHeadAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await assignFamilyHead({
    actor,
    familyId: value(form, "familyId"),
    userId: value(form, "userId"),
    reason: value(form, "reason") || "Appointment",
  });
  revalidatePath("/admin");
  redirect(`${returnTo(form, "/admin")}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function reassignFamilyAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await reassignFamily({
    actor,
    userId: value(form, "userId"),
    familyId: value(form, "familyId"),
    reason: value(form, "reason"),
  });
  revalidatePath("/admin");
  redirect(`${returnTo(form, "/admin")}?${result.ok ? "reassigned=1" : `error=${result.reason}`}`);
}

export async function setMembershipStatusAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const kind = value(form, "kind") === "family" ? "family" : "unit";
  const status = value(form, "status") as "SUSPENDED" | "REMOVED" | "ACTIVE";
  const result = await setMembershipStatus({
    actor,
    kind,
    membershipId: value(form, "membershipId"),
    status,
    reason: value(form, "reason") || "Administrative change",
  });
  revalidatePath("/admin");
  redirect(`${returnTo(form, "/admin")}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function assignPositionAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const campusId = value(form, "campusId");
  const result = await assignCampusPosition({
    actor,
    campusId,
    positionKey: value(form, "positionKey"),
    userId: value(form, "userId"),
    notes: optional(form, "notes") ?? undefined,
  });
  revalidatePath("/admin");
  const campus = await prisma.campus.findUnique({ where: { id: campusId } });
  redirect(`${returnTo(form, `/admin/campus/${campus?.key.toLowerCase() ?? "gk"}`)}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function removePositionAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const campusId = value(form, "campusId");
  const result = await removeCampusPosition({
    actor,
    campusId,
    positionKey: value(form, "positionKey"),
    reason: value(form, "reason") || "Position ended",
  });
  revalidatePath("/admin");
  const campus = await prisma.campus.findUnique({ where: { id: campusId } });
  redirect(`${returnTo(form, `/admin/campus/${campus?.key.toLowerCase() ?? "gk"}`)}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createProgramAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const startsAt = new Date(value(form, "startsAt"));
  const endsAtRaw = optional(form, "endsAt");
  const scope = value(form, "scope") as "CAMPUS" | "UNIT" | "FAMILY" | "DCG";
  const result = await createProgram(actor, {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    scope,
    campusId: optional(form, "campusId") ?? undefined,
    unitId: optional(form, "unitId") ?? undefined,
    familyId: optional(form, "familyId") ?? undefined,
    dcgGroupId: optional(form, "dcgGroupId") ?? undefined,
    startsAt,
    endsAt: endsAtRaw ? new Date(endsAtRaw) : undefined,
    venue: optional(form, "venue") ?? undefined,
    requiresRegistration: value(form, "requiresRegistration") === "on",
    capacity: optional(form, "capacity") ? Number(value(form, "capacity")) : undefined,
    visibility: value(form, "visibility") === "PUBLIC" ? "PUBLIC" : "MEMBERS",
  });
  revalidatePath("/admin/programs");
  redirect(`/admin/programs?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function updateProgramAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const startsAt = new Date(value(form, "startsAt"));
  const endsAtRaw = optional(form, "endsAt");
  const result = await updateProgram(actor, value(form, "programId"), {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    startsAt,
    endsAt: endsAtRaw ? new Date(endsAtRaw) : undefined,
    venue: optional(form, "venue") ?? undefined,
    capacity: optional(form, "capacity") ? Number(value(form, "capacity")) : undefined,
    requiresRegistration: value(form, "requiresRegistration") === "on",
    visibility: value(form, "visibility") === "PUBLIC" ? "PUBLIC" : "MEMBERS",
  });
  revalidatePath("/admin/programs");
  redirect(`/admin/programs?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function approveProgramAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await approveProgram(actor, value(form, "programId"), value(form, "approve") !== "false");
  revalidatePath("/admin/programs");
  redirect(`/admin/programs?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function cancelProgramAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const status = value(form, "status") === "POSTPONED" ? "POSTPONED" : "CANCELLED";
  const result = await cancelOrPostpone(actor, value(form, "programId"), status);
  revalidatePath("/admin/programs");
  redirect(`/admin/programs?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createAnnouncementAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await createAnnouncement(actor, {
    title: value(form, "title"),
    body: value(form, "body"),
    audience: value(form, "audience") as AnnouncementAudience,
    campusId: optional(form, "campusId"),
    unitId: optional(form, "unitId"),
    familyId: optional(form, "familyId"),
    dcgGroupId: optional(form, "dcgGroupId"),
    isPinned: value(form, "isPinned") === "on",
    expiresAt: optional(form, "expiresAt") ? new Date(value(form, "expiresAt")) : null,
    publish: value(form, "publish") === "on",
  });
  revalidatePath("/admin/announcements");
  redirect(`/admin/announcements?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function updateAnnouncementAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await updateAnnouncement(actor, value(form, "announcementId"), {
    title: value(form, "title"),
    body: value(form, "body"),
    isPinned: value(form, "isPinned") === "on",
    expiresAt: optional(form, "expiresAt") ? new Date(value(form, "expiresAt")) : null,
  });
  revalidatePath("/admin/announcements");
  redirect(`/admin/announcements?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function announcementStatusAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const action = value(form, "action");
  const result = action === "publish"
    ? await publishAnnouncement(actor, value(form, "announcementId"))
    : await archiveAnnouncement(actor, value(form, "announcementId"));
  revalidatePath("/admin/announcements");
  redirect(`/admin/announcements?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function openSessionAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const windowStart = new Date(value(form, "windowStart"));
  const windowEnd = new Date(value(form, "windowEnd"));
  const result = await openSession({
    actor,
    programId: value(form, "programId"),
    windowStart,
    windowEnd,
    title: optional(form, "title") ?? undefined,
  });
  revalidatePath("/admin/attendance");
  if (!result.ok) redirect(`/admin/attendance?error=${result.reason}`);
  redirect(`/admin/attendance/${result.sessionId}`);
}

export async function closeSessionAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await closeSession(actor, value(form, "sessionId"));
  revalidatePath("/admin/attendance");
  redirect(`/admin/attendance/${value(form, "sessionId")}?${result.ok ? "closed=1" : `error=${result.reason}`}`);
}

export async function markAttendanceAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await markManually({
    actor,
    sessionId: value(form, "sessionId"),
    userId: value(form, "userId"),
  });
  revalidatePath(`/admin/attendance/${value(form, "sessionId")}`);
  redirect(`/admin/attendance/${value(form, "sessionId")}?${result.ok ? "marked=1" : `error=${result.reason}`}`);
}

export async function correctAttendanceAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await correctRecord({
    actor,
    recordId: value(form, "recordId"),
    newStatus: value(form, "newStatus") || "EXCUSED",
    reason: value(form, "reason"),
  });
  revalidatePath(`/admin/attendance/${value(form, "sessionId")}`);
  redirect(`/admin/attendance/${value(form, "sessionId")}?${result.ok ? "corrected=1" : `error=${result.reason}`}`);
}

export async function reviewServiceRequestAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await reviewServiceRequest({
    actor,
    requestId: value(form, "requestId"),
    status: value(form, "status") as ServiceStatus,
    note: optional(form, "note") ?? undefined,
  });
  revalidatePath("/admin/services");
  redirect(`/admin/services?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createDcgGroupAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await createDcgGroup(actor, {
    campusId: value(form, "campusId"),
    name: value(form, "name"),
    location: optional(form, "location") ?? undefined,
  });
  revalidatePath("/admin/dcg");
  redirect(`/admin/dcg?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function updateDcgGroupAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await updateDcgGroup(actor, {
    groupId: value(form, "groupId"),
    name: value(form, "name"),
    location: optional(form, "location") ?? undefined,
    isActive: value(form, "isActive") === "on",
  });
  revalidatePath("/admin/dcg");
  redirect(`/admin/dcg?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function setAccountStatusAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await setAccountStatus(
    actor,
    value(form, "userId"),
    value(form, "status") as "ACTIVE" | "SUSPENDED" | "GRADUATED" | "DEACTIVATED",
    value(form, "reason") || "Administrative action",
  );
  revalidatePath("/admin/members");
  redirect(`/admin/members?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function storageUsageAction() {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  let message = "recorded";
  try {
    await recordStorageUsage();
  } catch (error) {
    message = String((error as Error).message).slice(0, 40);
  }
  revalidatePath("/admin/system");
  redirect(`/admin/system?storage=${encodeURIComponent(message)}`);
}

export async function reconcileFybAction() {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const result = await reconcileFybCordDesignations(actor);
  revalidatePath("/admin");
  redirect(`/admin/leadership?${result.ok ? "reconciled=1" : `error=${result.reason}`}`);
}

export async function grantRoleAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const { grantRole } = await import("@/modules/system/system.service");
  const result = await grantRole(actor, {
    userId: value(form, "userId"),
    roleKey: value(form, "roleKey") as never,
    scopeType: value(form, "scopeType") as never,
    campusId: optional(form, "campusId"),
    unitId: optional(form, "unitId"),
    familyId: optional(form, "familyId"),
    dcgGroupId: optional(form, "dcgGroupId"),
    genderScope: optional(form, "genderScope") as "MALE" | "FEMALE" | null,
  });
  revalidatePath("/admin/system");
  redirect(`/admin/system?${result.ok ? "granted=1" : `error=${result.reason}`}`);
}

export async function revokeRoleAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const { revokeRole } = await import("@/modules/system/system.service");
  const result = await revokeRole(actor, value(form, "assignmentId"), value(form, "reason") || "Revoked by administrator");
  revalidatePath("/admin/system");
  redirect(`/admin/system?${result.ok ? "revoked=1" : `error=${result.reason}`}`);
}


export async function acknowledgeAlertAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  if (!can(actor, "system:manage")) redirect("/admin/system/alerts?error=FORBIDDEN");
  const alertId = value(form, "alertId");
  const alert = await prisma.adminAlert.findUnique({ where: { id: alertId } });
  if (!alert) redirect("/admin/system/alerts?error=NOT_FOUND");
  await prisma.adminAlert.update({ where: { id: alertId }, data: { acknowledgedAt: new Date() } });
  await recordAudit({ ...actorAuditFields(actor), action: "system.alert.acknowledge", entityType: "AdminAlert", entityId: alertId, before: { category: alert.category } });
  revalidatePath("/admin/system/alerts");
  redirect("/admin/system/alerts?updated=1");
}

export async function reviewAccountDeletionAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const decision = value(form, "decision") === "APPROVED" ? "APPROVED" : "REJECTED";
  const result = await reviewAccountDeletionRequest({
    actor,
    requestId: value(form, "requestId"),
    decision,
    note: optional(form, "note") ?? undefined,
  });
  revalidatePath("/admin/account-deletion-requests");
  redirect(`/admin/account-deletion-requests?${result.ok ? "decided=1" : `error=${result.reason}`}`);
}


export async function assignAdministrativePositionAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const result = await assignAdministrativePosition(actor, {
    userId,
    positionKey: value(form, "positionKey"),
    reason: optional(form, "reason") ?? undefined,
  });
  revalidatePath(`/admin/members/${userId}`);
  redirect(`/admin/members/${userId}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function revokeAdministrativeAssignmentAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor) redirect("/admin/login");
  const userId = value(form, "userId");
  const result = await revokeAdministrativeAssignment(actor, {
    assignmentId: value(form, "assignmentId"),
    reason: value(form, "reason") || "Administrative assignment ended",
  });
  revalidatePath(`/admin/members/${userId}`);
  redirect(`/admin/members/${userId}?${result.ok ? "revoked=1" : `error=${result.reason}`}`);
}
