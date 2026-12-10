"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import {
  addPrayerRequestNote,
  assignPrayerRequest,
  deletePrayerRequest,
  updatePrayerRequestStatus,
} from "@/modules/prayer/prayer.service";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function baseFor(actor: Awaited<ReturnType<typeof getWorkspaceActor>>) {
  return actor?.workspaceBase ?? (actor?.isSuperAdmin ? "/super-admin" : "/admin");
}

export async function updatePrayerStatusAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const campusKey = normalizeCampusKey(text(formData, "campusKey"));
  const result = await updatePrayerRequestStatus({ actor, requestId, status: text(formData, "status"), campusKey });
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests`);
  revalidatePath(`${base}/prayer-requests/${requestId}`);
  const campusQuery = normalizeCampusKey(text(formData, "campusKey"));
  redirect(result.ok ? `${base}/prayer-requests/${requestId}?campus=${campusQuery ?? "GK"}&updated=status` : `${base}/prayer-requests/${requestId}?campus=${campusQuery ?? "GK"}&error=${result.reason.toLowerCase()}`);
}

export async function addPrayerNoteAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const campusKey = normalizeCampusKey(text(formData, "campusKey"));
  const result = await addPrayerRequestNote({ actor, requestId, body: text(formData, "body"), campusKey });
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests/${requestId}`);
  const campusQuery = normalizeCampusKey(text(formData, "campusKey"));
  redirect(result.ok ? `${base}/prayer-requests/${requestId}?campus=${campusQuery ?? "GK"}&updated=note` : `${base}/prayer-requests/${requestId}?campus=${campusQuery ?? "GK"}&error=${result.reason.toLowerCase()}`);
}

export async function assignPrayerAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const campusKey = normalizeCampusKey(text(formData, "campusKey"));
  const result = await assignPrayerRequest({
    actor,
    requestId,
    assignedToId: text(formData, "assignedToId") || null,
    campusKey,
  });
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests/${requestId}`);
  const campusQuery = normalizeCampusKey(text(formData, "campusKey"));
  redirect(result.ok ? `${base}/prayer-requests/${requestId}?campus=${campusQuery ?? "GK"}&updated=assignment` : `${base}/prayer-requests/${requestId}?campus=${campusQuery ?? "GK"}&error=${result.reason.toLowerCase()}`);
}

export async function deletePrayerAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const campusKey = normalizeCampusKey(text(formData, "campusKey"));
  const result = await deletePrayerRequest(actor, requestId, campusKey);
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests`);
  redirect(result.ok ? `${base}/prayer-requests?updated=deleted` : `${base}/prayer-requests/${requestId}?error=${result.reason.toLowerCase()}`);
}
