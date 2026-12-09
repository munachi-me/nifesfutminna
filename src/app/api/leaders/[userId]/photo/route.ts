import { allCampusPrismas } from "@/lib/db/client";
import { getStorageProvider, isStorageConfigured } from "@/lib/storage";

async function loadExecutivePhoto(db: ReturnType<typeof allCampusPrismas>[number]["db"], userId: string, now: Date) {
  const user = await db.user.findFirst({
    where: {
      id: userId,
      status: "ACTIVE",
      photoFileId: { not: null },
      OR: [
        {
          leadershipAssignments: {
            some: {
              effectiveFrom: { lte: now },
              OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
              position: { isActive: true },
            },
          },
        },
        { unitMemberships: { some: { role: "HEAD", status: "ACTIVE", unit: { isActive: true } } } },
        { familyHeadTerms: { some: { endedAt: null, family: { academicLevel: "500" } } } },
      ],
    },
    select: { photoFileId: true },
  });
  if (!user?.photoFileId) return null;
  const file = await db.storedFile.findUnique({ where: { id: user.photoFileId } });
  if (!file || file.category !== "PROFILE_PHOTO" || file.visibility === "QUARANTINED") return null;
  await db.fileAccessAudit
    .create({ data: { fileId: file.id, granted: true, detail: "public-executive-photo" } })
    .catch(() => undefined);
  return file;
}

export async function GET(_request: Request, context: { params: Promise<{ userId: string }> }) {
  const { userId } = await context.params;
  const now = new Date();
  let file: Awaited<ReturnType<typeof loadExecutivePhoto>> = null;
  for (const { db } of allCampusPrismas()) {
    file = await loadExecutivePhoto(db, userId, now);
    if (file) break;
  }
  if (!file) return new Response("Not found", { status: 404 });
  if (!isStorageConfigured()) return new Response("Storage not configured", { status: 503 });

  const provider = getStorageProvider();
  if (file.visibility === "PUBLIC") {
    return Response.redirect(
      provider.publicUrl(file.storageKey, file.resourceType as "image" | "raw", file.format, {
        width: 800,
        height: 600,
        crop: "fill",
        gravity: "face",
      }),
      302,
    );
  }

  const upstream = await fetch(provider.privateDownloadUrl(file.storageKey, file.resourceType as "image" | "raw"));
  if (!upstream.ok || !upstream.body) return new Response("Storage error", { status: 502 });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalName)}"`,
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
