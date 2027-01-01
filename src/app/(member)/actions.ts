"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentActor, getMemberPortalAccess } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import {
  applyToFamily,
  applyToUnit,
  withdrawUnitApplication,
} from "@/modules/membership/membership.service";
import { joinDcgGroup } from "@/modules/dcg/dcg.service";
import { requestMembershipExit, withdrawMembershipExit } from "@/modules/membership-exit/exit.service";
import { updateOwnProfile } from "@/modules/members/member.service";
import {
  requestAccountDeletion,
  withdrawAccountDeletionRequest,
} from "@/modules/members/account-deletion.service";
import { updateNotificationPreferences } from "@/modules/notifications/services/notification.service";
import { registerForProgram } from "@/modules/programs/programs.service";
import { uploadFile } from "@/modules/files/files.service";
import type { CampusKey } from "@/lib/db/campus-constants";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

async function memberActor() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const access = await getMemberPortalAccess(actor.id);
  if (!access) redirect("/login");
  if (!access.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(access.email)}`);
  if (!access.onboardingCompletedAt) redirect("/onboarding");
  return actor;
}


export async function applyToUnitAction(form: FormData) {
  const actor = await memberActor();
  const result = await applyToUnit(actor, value(form, "unitId"), value(form, "note") || undefined);
  revalidatePath("/units");
  redirect(`/units?${result.ok ? "applied=1" : `error=${result.reason}`}`);
}

export async function withdrawUnitApplicationAction(form: FormData) {
  const actor = await memberActor();
  const result = await withdrawUnitApplication(actor, value(form, "applicationId"));
  revalidatePath("/units");
  redirect(`/units?${result.ok ? "withdrawn=1" : `error=${result.reason}`}`);
}

export async function leaveUnitAction(form: FormData) {
  const actor = await memberActor();
  const membershipId = value(form, "membershipId") || (await prisma.unitMembership.findUnique({
    where: { unitId_userId: { unitId: value(form, "unitId"), userId: actor.id } },
    select: { id: true },
  }))?.id;
  if (!membershipId) redirect("/units?error=NOT_FOUND");
  const result = await requestMembershipExit(actor, {
    membershipType: "UNIT",
    membershipId,
    reason: value(form, "reason") || undefined,
  });
  revalidatePath("/units");
  redirect(`/units?${result.ok ? "exitRequested=1" : `error=${result.reason}`}`);
}

export async function leaveFamilyAction(form: FormData) {
  const actor = await memberActor();
  const membershipId = value(form, "membershipId");
  if (!membershipId) redirect("/families?error=NOT_FOUND");
  const result = await requestMembershipExit(actor, {
    membershipType: "FAMILY",
    membershipId,
    reason: value(form, "reason") || undefined,
  });
  revalidatePath("/families");
  redirect(`/families?${result.ok ? "exitRequested=1" : `error=${result.reason}`}`);
}

export async function withdrawExitRequestAction(form: FormData) {
  const actor = await memberActor();
  const result = await withdrawMembershipExit(actor, value(form, "requestId"));
  const returnTo = value(form, "returnTo");
  const safeReturn = ["/units", "/families", "/dcg", "/dashboard/memberships"].includes(returnTo) || /^\/dcg\/[A-Za-z0-9_-]+$/.test(returnTo)
    ? returnTo
    : "/dashboard/memberships";
  revalidatePath("/units");
  revalidatePath("/families");
  revalidatePath("/dcg");
  revalidatePath("/dashboard/memberships");
  redirect(`${safeReturn}?${result.ok ? "exitWithdrawn=1" : `error=${result.reason}`}`);
}

export async function applyToFamilyAction(form: FormData) {
  const actor = await memberActor();
  const result = await applyToFamily(actor, value(form, "familyId"), value(form, "note") || undefined);
  revalidatePath("/families");
  redirect(`/families?${result.ok ? "applied=1" : `error=${result.reason}`}`);
}

export async function joinDcgAction(form: FormData) {
  const actor = await memberActor();
  const result = await joinDcgGroup(actor, value(form, "groupId"));
  revalidatePath("/dcg");
  redirect(`/dcg?${result.ok ? "requested=1" : `error=${result.reason}`}`);
}

export async function leaveDcgAction(form: FormData) {
  const actor = await memberActor();
  const groupId = value(form, "groupId");
  const membershipId = value(form, "membershipId") || (await prisma.dcgMembership.findUnique({
    where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: actor.id } },
    select: { id: true },
  }))?.id;
  if (!membershipId) redirect(`/dcg/${groupId}?error=NOT_FOUND`);
  const result = await requestMembershipExit(actor, {
    membershipType: "DCG",
    membershipId,
    reason: value(form, "reason") || undefined,
  });
  revalidatePath("/dcg");
  revalidatePath(`/dcg/${groupId}`);
  redirect(`/dcg/${groupId}?${result.ok ? "exitRequested=1" : `error=${result.reason}`}`);
}

export async function registerProgramAction(form: FormData) {
  const actor = await memberActor();
  const result = await registerForProgram(actor, value(form, "programId"));
  revalidatePath("/dashboard/programs");
  redirect(`/dashboard/programs?${result.ok ? "registered=1" : `error=${result.reason}`}`);
}

export async function updateProfileAction(form: FormData) {
  const actor = await memberActor();
  const result = await updateOwnProfile(actor, {
    name: value(form, "name") || undefined,
    phone: value(form, "phone"),
    location: value(form, "location"),
    department: value(form, "department"),
    academicLevel: value(form, "academicLevel"),
    birthdayDay: value(form, "birthdayDay"),
    birthdayMonth: value(form, "birthdayMonth"),
    birthdayVisible: form.get("birthdayVisible") === "on",
    birthdayPublic: form.get("birthdayPublic") === "on",
  });
  revalidatePath("/profile");
  revalidatePath("/settings");
  const returnTo = value(form, "returnTo") === "/profile" ? "/profile" : "/settings";
  redirect(`${returnTo}?${result.ok ? "saved=1" : `error=${result.reason}`}`);
}

export async function dismissBirthdayPopupAction(occurrenceId: string) {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false as const };
  const { dismissBirthdayPopup } = await import("@/modules/birthdays/birthday-celebration.service");
  await dismissBirthdayPopup(actor, occurrenceId);
  revalidatePath("/dashboard");
  return { ok: true as const };
}

export async function uploadProfilePhotoAction(form: FormData) {
  const actor = await memberActor();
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
    const { invalidateBirthdayFlyersForUser } = await import("@/modules/birthdays/birthday-celebration.service");
    await invalidateBirthdayFlyersForUser(actor.id, "PROFILE_PHOTO_CHANGED");
  } catch {
    redirect(`${returnTo}?error=UPLOAD_FAILED`);
  }
  revalidatePath("/profile");
  revalidatePath("/settings");
  redirect(`${returnTo}?saved=1`);
}

export async function markNotificationReadAction(form: FormData) {
  const actor = await memberActor();
  await prisma.notification.updateMany({
    where: { id: value(form, "notificationId"), userId: actor.id, recipientContext: "MEMBER" },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  redirect("/notifications?updated=1");
}

export async function markNotificationReadSilentAction(notificationId: string, context: "MEMBER" | "ADMIN" = "MEMBER", campusKey?: CampusKey | null) {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false as const };
  const { markNotificationRead } = await import("@/modules/notifications/services/notification-inbox.service");
  const result = await markNotificationRead(actor, notificationId, context, campusKey);
  if (result.updated > 0) {
    revalidatePath("/notifications");
    revalidatePath("/dashboard");
  }
  return { ok: true as const, updated: result.updated };
}

export async function markNotificationUnreadSilentAction(notificationId: string, context: "MEMBER" | "ADMIN" = "MEMBER", campusKey?: CampusKey | null) {
  const actor = await getCurrentActor();
  if (!actor) return { ok: false as const };
  const { markNotificationUnread } = await import("@/modules/notifications/services/notification-inbox.service");
  const result = await markNotificationUnread(actor, notificationId, context, campusKey);
  if (result.updated > 0) {
    revalidatePath("/notifications");
    revalidatePath("/dashboard");
  }
  return { ok: true as const, updated: result.updated };
}

export async function markAllNotificationsReadAction() {
  const actor = await memberActor();
  const { markAllNotificationsRead } = await import("@/modules/notifications/services/notification-inbox.service");
  await markAllNotificationsRead(actor, "MEMBER");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  redirect("/notifications?updated=1");
}

export async function checkInAction(form: FormData) {
  const actor = await memberActor();
  const { headers } = await import("next/headers");
  const headerStore = await headers();
  const { checkInByToken } = await import("@/modules/attendance/attendance.service");
  const result = await checkInByToken({
    actor,
    token: value(form, "token"),
    ip: headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: headerStore.get("user-agent"),
  });
  redirect(`/attendance/check-in?${result.ok ? "checkedin=1" : `error=${result.reason}`}`);
}

export async function changePasswordAction(form: FormData) {
  const actor = await memberActor();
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
  const actor = await memberActor();
  await updateNotificationPreferences(actor.id, {
    emailEnabled: form.get("emailEnabled") === "on",
    inAppEnabled: form.get("inAppEnabled") === "on",
    pushEnabled: form.get("pushEnabled") === "on",
    applicationUpdates: form.get("applicationUpdates") === "on",
    announcementUpdates: form.get("announcementUpdates") === "on",
    programUpdates: form.get("programUpdates") === "on",
    attendanceUpdates: form.get("attendanceUpdates") === "on",
    serviceUpdates: form.get("serviceUpdates") === "on",
    birthdayUpdates: form.get("birthdayUpdates") === "on",
  });
  revalidatePath("/settings");
  redirect("/settings?preferences=1");
}

export async function requestAccountDeletionAction(form: FormData) {
  const actor = await memberActor();
  if (form.get("confirm") !== "on") redirect("/settings?error=CONFIRM_REQUIRED#account-deletion");
  const result = await requestAccountDeletion(actor, value(form, "reason") || undefined);
  revalidatePath("/settings");
  redirect(`/settings?${result.ok ? "deletion=requested" : `error=${result.reason}`}#account-deletion`);
}

export async function withdrawAccountDeletionAction() {
  const actor = await memberActor();
  const result = await withdrawAccountDeletionRequest(actor);
  revalidatePath("/settings");
  redirect(`/settings?${result.ok ? "deletion=withdrawn" : `error=${result.reason}`}#account-deletion`);
}
