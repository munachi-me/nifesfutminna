"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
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
  const result = await updatePrayerRequestStatus({ actor, requestId, status: text(formData, "status") });
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests`);
  revalidatePath(`${base}/prayer-requests/${requestId}`);
  redirect(result.ok ? `${base}/prayer-requests/${requestId}?updated=status` : `${base}/prayer-requests/${requestId}?error=${result.reason.toLowerCase()}`);
}

export async function addPrayerNoteAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const result = await addPrayerRequestNote({ actor, requestId, body: text(formData, "body") });
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests/${requestId}`);
  redirect(result.ok ? `${base}/prayer-requests/${requestId}?updated=note` : `${base}/prayer-requests/${requestId}?error=${result.reason.toLowerCase()}`);
}

export async function assignPrayerAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const result = await assignPrayerRequest({
    actor,
    requestId,
    assignedToId: text(formData, "assignedToId") || null,
  });
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests/${requestId}`);
  redirect(result.ok ? `${base}/prayer-requests/${requestId}?updated=assignment` : `${base}/prayer-requests/${requestId}?error=${result.reason.toLowerCase()}`);
}

export async function deletePrayerAction(formData: FormData) {
  const actor = await getWorkspaceActor();
  const requestId = text(formData, "requestId");
  if (!actor || !requestId) redirect("/admin/prayer-requests?error=forbidden");
  const result = await deletePrayerRequest(actor, requestId);
  const base = baseFor(actor);
  revalidatePath(`${base}/prayer-requests`);
  redirect(result.ok ? `${base}/prayer-requests?updated=deleted` : `${base}/prayer-requests/${requestId}?error=${result.reason.toLowerCase()}`);
}
