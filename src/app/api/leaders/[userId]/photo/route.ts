import { prisma } from "@/lib/db/client";
import { getStorageProvider, isStorageConfigured } from "@/lib/storage";

export async function GET(_request: Request, context: { params: Promise<{ userId: string }> }) {
  const { userId } = await context.params;
  const now = new Date();
  const user = await prisma.user.findFirst({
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
        { familyHeadTerms: { some: { endedAt: null, family: { identity: { level: "500" } } } } },
      ],
    },
    select: { photoFileId: true },
  });
  if (!user?.photoFileId) return new Response("Not found", { status: 404 });

  const file = await prisma.storedFile.findUnique({ where: { id: user.photoFileId } });
  if (!file || file.category !== "PROFILE_PHOTO" || file.visibility === "QUARANTINED") {
    return new Response("Not found", { status: 404 });
  }
  if (!isStorageConfigured()) return new Response("Storage not configured", { status: 503 });

  await prisma.fileAccessAudit
    .create({ data: { fileId: file.id, granted: true, detail: "public-executive-photo" } })
    .catch(() => undefined);

  const provider = getStorageProvider();
  if (file.visibility === "PUBLIC") {
    return Response.redirect(
      file.secureUrl ?? provider.publicUrl(file.storageKey, file.resourceType as "image" | "raw", file.format),
      302,
    );
  }

  const upstream = await fetch(provider.privateDownloadUrl(file.storageKey, file.resourceType as "image" | "raw"));
  if (!upstream.ok || !upstream.body) return new Response("Storage error", { status: 502 });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalName)}"`,
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
