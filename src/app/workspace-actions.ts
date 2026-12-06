"use server";

import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { getAdminActor } from "@/lib/auth/admin-server";
import { clearAdminContext, setAdminContext } from "@/lib/auth/admin-context";
import { clearSuperAdminSession } from "@/lib/auth/super-admin";
import { adminLandingPath, getActiveAdminAssignment } from "@/modules/administration/admin-positions";

function assignmentId(form: FormData): string {
  return String(form.get("assignmentId") ?? "").trim();
}

/** Enter an administrative workspace from an authenticated member session. */
export async function enterAdminWorkspaceAction(form: FormData) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const id = assignmentId(form);
  const active = id ? await getActiveAdminAssignment(actor.id, id) : null;
  if (!active) redirect("/dashboard?workspaceError=unavailable");

  await clearSuperAdminSession();
  await setAdminContext(actor.id, id);
  redirect(adminLandingPath(active.option));
}

/** Change the active assignment without leaving the administrative workspace. */
export async function switchAdminContextAction(form: FormData) {
  const actor = await getAdminActor();
  if (!actor || actor.isSuperAdmin) redirect("/admin");
  const id = assignmentId(form);
  const active = id ? await getActiveAdminAssignment(actor.id, id) : null;
  if (!active) redirect("/admin");

  await setAdminContext(actor.id, id);
  redirect(adminLandingPath(active.option));
}

/** Leave the administrative context while keeping the member session intact. */
export async function returnToMemberWorkspaceAction() {
  await clearAdminContext();
  redirect("/dashboard");
}
