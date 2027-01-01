import { prisma } from "@/lib/db/client";
import { uploadFile, validateUpload } from "@/modules/files/files.service";
import { isMobileResponse, mobileError, mobileJson, mobileUserForId, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as
    | { photoBase64?: string; photoMimeType?: string; photoName?: string }
    | null;
  if (!body?.photoBase64) return mobileError("PHOTO_REQUIRED", 400);
  const mimeType = body.photoMimeType ?? "image/jpeg";
  const content = Buffer.from(body.photoBase64, "base64");
  const validation = validateUpload(mimeType, content.byteLength);
  if (!validation.ok || validation.kind !== "IMAGE") return mobileError("PHOTO_INVALID", 400);

  try {
    const uploaded = await uploadFile({
      actor: session.actor,
      name: body.photoName ?? "profile.jpg",
      mimeType,
      content,
      category: "PROFILE_PHOTO",
      visibility: "PUBLIC",
      personal: true,
    });
    await prisma.user.update({ where: { id: session.actor.id }, data: { photoFileId: uploaded.id } });
    const user = await mobileUserForId(session.actor.id, session.actor);
    return mobileJson({ user });
  } catch {
    return mobileError("PHOTO_INVALID", 400);
  }
}
