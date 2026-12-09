"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import {
  applyToFamily,
  applyToUnit,
  leaveUnit,
  withdrawUnitApplication,
} from "@/modules/membership/membership.service";
import {
  addDcgMember,
  cancelDcgMeeting,
  createDcgAnnouncement,
  createDcgMeeting,
  decideDcgMembership,
  deleteDcgResource,
  joinDcgGroup,
  leaveDcgGroup,
  removeDcgMember,
  updateDcgMeeting,
  updateDcgResource,
  uploadDcgResource,
} from "@/modules/dcg/dcg.service";
import { closeSession, correctRecord, markManually, openSession } from "@/modules/attendance/attendance.service";
import { updateOwnProfile } from "@/modules/members/member.service";
import {
  requestAccountDeletion,
  withdrawAccountDeletionRequest,
} from "@/modules/members/account-deletion.service";
import { updateNotificationPreferences } from "@/modules/notifications/services/notification.service";
import { registerForProgram } from "@/modules/programs/programs.service";
import { uploadFile } from "@/modules/files/files.service";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function optional(form: FormData, key: string): string | null {
  const raw = value(form, key);
  return raw.length > 0 ? raw : null;
}

function dateTime(form: FormData, key: string): Date {
  const raw = value(form, key);
  return raw ? new Date(raw) : new Date(NaN);
}

export async function applyToUnitAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await applyToUnit(actor, value(form, "unitId"), value(form, "note") || undefined);
  revalidatePath("/units");
  redirect(`/units?${result.ok ? "applied=1" : `error=${result.reason}`}`);
}

export async function withdrawUnitApplicationAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await withdrawUnitApplication(actor, value(form, "applicationId"));
  revalidatePath("/units");
  redirect(`/units?${result.ok ? "withdrawn=1" : `error=${result.reason}`}`);
}

export async function leaveUnitAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await leaveUnit(actor, value(form, "unitId"));
  revalidatePath("/units");
  redirect(`/units?${result.ok ? "left=1" : `error=${result.reason}`}`);
}

export async function applyToFamilyAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await applyToFamily(actor, value(form, "familyId"), value(form, "note") || undefined);
  revalidatePath("/families");
  redirect(`/families?${result.ok ? "applied=1" : `error=${result.reason}`}`);
}

export async function joinDcgAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await joinDcgGroup(actor, value(form, "groupId"));
  revalidatePath("/dcg");
  redirect(`/dcg?${result.ok ? "requested=1" : `error=${result.reason}`}`);
}

export async function leaveDcgAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await leaveDcgGroup(actor, groupId);
  revalidatePath("/dcg");
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "left=1" : `error=${result.reason}`}`);
}

export async function decideDcgMembershipAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await decideDcgMembership({
    actor,
    membershipId: value(form, "membershipId"),
    status: value(form, "status") === "REJECTED" ? "REJECTED" : "ACTIVE",
    note: optional(form, "note") ?? undefined,
  });
  revalidatePath(`/dcg/${groupId}`);
  revalidatePath("/dcg/manage");
  redirect(`/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function addDcgMemberAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await addDcgMember({ actor, groupId, userId: value(form, "userId") });
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "assigned=1" : `error=${result.reason}`}`);
}

export async function removeDcgMemberAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await removeDcgMember(actor, value(form, "membershipId"));
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createDcgMeetingAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await createDcgMeeting(actor, groupId, {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    startsAt: dateTime(form, "startsAt"),
    endsAt: optional(form, "endsAt") ? dateTime(form, "endsAt") : undefined,
    venue: optional(form, "venue") ?? undefined,
  });
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function updateDcgMeetingAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await updateDcgMeeting(actor, value(form, "programId"), {
    title: value(form, "title"),
    description: optional(form, "description") ?? undefined,
    startsAt: dateTime(form, "startsAt"),
    endsAt: optional(form, "endsAt") ? dateTime(form, "endsAt") : undefined,
    venue: optional(form, "venue") ?? undefined,
  });
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function cancelDcgMeetingAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await cancelDcgMeeting(actor, value(form, "programId"));
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function createDcgAnnouncementAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await createDcgAnnouncement(actor, {
    title: value(form, "title"),
    body: value(form, "body"),
    groupId,
    isPinned: value(form, "isPinned") === "on",
    expiresAt: optional(form, "expiresAt") ? dateTime(form, "expiresAt") : null,
    publish: true,
  });
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "created=1" : `error=${result.reason}`}`);
}

export async function uploadDcgResourceAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) redirect(`/dcg/${groupId}?error=NO_FILE`);
  const result = await uploadDcgResource({
    actor,
    groupId,
    name: file.name,
    mimeType: file.type,
    content: Buffer.from(await file.arrayBuffer()),
    title: optional(form, "title") ?? undefined,
    description: optional(form, "description") ?? undefined,
    category: optional(form, "category") ?? undefined,
  });
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "uploaded=1" : `error=${result.reason}`}`);
}

export async function updateDcgResourceAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await updateDcgResource(actor, value(form, "fileId"), {
    title: optional(form, "title") ?? undefined,
    description: optional(form, "description") ?? undefined,
    category: optional(form, "category") ?? undefined,
  });
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "updated=1" : `error=${result.reason}`}`);
}

export async function deleteDcgResourceAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await deleteDcgResource(actor, value(form, "fileId"));
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "deleted=1" : `error=${result.reason}`}`);
}

export async function openDcgSessionAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const groupId = value(form, "groupId");
  const result = await openSession({
    actor,
    programId: value(form, "programId"),
    windowStart: dateTime(form, "windowStart"),
    windowEnd: dateTime(form, "windowEnd"),
    title: optional(form, "title") ?? undefined,
  });
  revalidatePath(`/dcg/${groupId}`);
  if (!result.ok) redirect(`/dcg/${groupId}?error=${result.reason}`);
  redirect(`/dcg/attendance/${result.sessionId}`);
}

export async function closeDcgSessionAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const sessionId = value(form, "sessionId");
  const result = await closeSession(actor, sessionId);
  revalidatePath(`/dcg/attendance/${sessionId}`);
  redirect(`/dcg/attendance/${sessionId}?${result.ok ? "closed=1" : `error=${result.reason}`}`);
}

export async function markDcgAttendanceAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const sessionId = value(form, "sessionId");
  const result = await markManually({ actor, sessionId, userId: value(form, "userId") });
  revalidatePath(`/dcg/attendance/${sessionId}`);
  redirect(`/dcg/attendance/${sessionId}?${result.ok ? "marked=1" : `error=${result.reason}`}`);
}

export async function correctDcgAttendanceAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const sessionId = value(form, "sessionId");
  const result = await correctRecord({
    actor,
    recordId: value(form, "recordId"),
    newStatus: value(form, "newStatus"),
    reason: value(form, "reason") || "Authorized correction",
  });
  revalidatePath(`/dcg/attendance/${sessionId}`);
  redirect(`/dcg/attendance/${sessionId}?${result.ok ? "corrected=1" : `error=${result.reason}`}`);
}

export async function registerProgramAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await registerForProgram(actor, value(form, "programId"));
  revalidatePath("/dashboard/programs");
  redirect(`/dashboard/programs?${result.ok ? "registered=1" : `error=${result.reason}`}`);
}

export async function updateProfileAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await updateOwnProfile(actor, {
    name: value(form, "name") || undefined,
    phone: value(form, "phone"),
    location: value(form, "location"),
    department: value(form, "department"),
    academicLevel: value(form, "academicLevel"),
  });
  revalidatePath("/profile");
  revalidatePath("/settings");
  const returnTo = value(form, "returnTo") === "/profile" ? "/profile" : "/settings";
  redirect(`${returnTo}?${result.ok ? "saved=1" : `error=${result.reason}`}`);
}

export async function uploadProfilePhotoAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const returnTo = value(form, "returnTo") === "/settings" ? "/settings" : "/profile";
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) redirect(`${returnTo}?error=NO_FILE`);
  try {
    const uploaded = await uploadFile({
      actor,
      name: photo.name,
      mimeType: photo.type,
      content: Buffer.from(await photo.arrayBuffer()),
      category: "PROFILE_PHOTO",
      visibility: "PRIVATE",
      personal: true,
    });
    await prisma.user.update({ where: { id: actor.id }, data: { photoFileId: uploaded.id } });
  } catch {
    redirect(`${returnTo}?error=UPLOAD_FAILED`);
  }
  revalidatePath("/profile");
  revalidatePath("/settings");
  redirect(`${returnTo}?saved=1`);
}

export async function markNotificationReadAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  await prisma.notification.updateMany({
    where: { id: value(form, "notificationId"), userId: actor.id },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  redirect("/notifications?updated=1");
}

export async function markNotificationReadSilentAction(notificationId: string) {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false as const };
  const updated = await prisma.notification.updateMany({
    where: { id: notificationId, userId: actor.id, readAt: null },
    data: { readAt: new Date() },
  });
  if (updated.count > 0) revalidatePath("/notifications");
  return { ok: true as const, updated: updated.count };
}

export async function markAllNotificationsReadAction() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  await prisma.notification.updateMany({ where: { userId: actor.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
  redirect("/notifications?updated=1");
}

export async function checkInAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const { headers } = await import("next/headers");
  const headerStore = await headers();
  const { checkInByToken } = await import("@/modules/attendance/attendance.service");
  const result = await checkInByToken({
    actor,
    token: value(form, "token"),
    ip: headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: headerStore.get("user-agent"),
  });
  revalidatePath("/attendance");
  redirect(`/attendance?${result.ok ? "checkedin=1" : `error=${result.reason}`}`);
}

export async function changePasswordAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const currentPassword = value(form, "currentPassword");
  const newPassword = value(form, "newPassword");
  if (newPassword.length < 10) redirect("/settings/security?error=PASSWORD_TOO_SHORT");
  if (!actor.campusKey) redirect("/login");
  const { authForCampus } = await import("@/lib/auth/auth");
  const { headers } = await import("next/headers");
  try {
    await authForCampus(actor.campusKey).api.changePassword({
      body: { currentPassword, newPassword, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch {
    redirect("/settings/security?error=CHANGE_FAILED");
  }
  redirect("/settings/security?changed=1");
}


export async function updateNotificationPreferencesAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  await updateNotificationPreferences(actor.id, {
    emailEnabled: form.get("emailEnabled") === "on",
    inAppEnabled: form.get("inAppEnabled") === "on",
    applicationUpdates: form.get("applicationUpdates") === "on",
    announcementUpdates: form.get("announcementUpdates") === "on",
    programUpdates: form.get("programUpdates") === "on",
    attendanceUpdates: form.get("attendanceUpdates") === "on",
    serviceUpdates: form.get("serviceUpdates") === "on",
  });
  revalidatePath("/settings");
  redirect("/settings?preferences=1");
}

export async function requestAccountDeletionAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (form.get("confirm") !== "on") redirect("/settings?error=CONFIRM_REQUIRED#account-deletion");
  const result = await requestAccountDeletion(actor, value(form, "reason") || undefined);
  revalidatePath("/settings");
  redirect(`/settings?${result.ok ? "deletion=requested" : `error=${result.reason}`}#account-deletion`);
}

export async function withdrawAccountDeletionAction() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const result = await withdrawAccountDeletionRequest(actor);
  revalidatePath("/settings");
  redirect(`/settings?${result.ok ? "deletion=withdrawn" : `error=${result.reason}`}#account-deletion`);
}
