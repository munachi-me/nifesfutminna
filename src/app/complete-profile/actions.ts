"use server";

import { redirect } from "next/navigation";
import { getActiveAuthSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { uploadFile } from "@/modules/files/files.service";

export async function uploadProfilePhotoAction(form: FormData) {
  const active = await getActiveAuthSession();
  if (!active) redirect("/login");
  const session = active.session;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, emailVerified: true, status: true },
  });
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(user.email)}`);
  if (user.status !== "ACTIVE") redirect("/login");

  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) redirect("/complete-profile?error=PHOTO_REQUIRED");

  try {
    const uploaded = await uploadFile({
      actor: { id: user.id, status: "ACTIVE", campusKey: active.campusKey, assignments: [] },
      name: photo.name,
      mimeType: photo.type,
      content: Buffer.from(await photo.arrayBuffer()),
      category: "PROFILE_PHOTO",
      visibility: "PRIVATE",
      personal: true,
    });
    await prisma.user.update({ where: { id: user.id }, data: { photoFileId: uploaded.id } });
  } catch {
    redirect("/complete-profile?error=PHOTO_INVALID");
  }

  redirect("/dashboard?photo=updated");
}
