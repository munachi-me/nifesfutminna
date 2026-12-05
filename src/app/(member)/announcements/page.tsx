import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

export default async function MemberAnnouncements() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: { unitMemberships: true, familyMemberships: { include: { family: true } }, dcgMemberships: true, campus: true },
  });
  if (!user) return null;
  const unitIds = user.unitMemberships.map((m) => m.unitId);
  const familyIds = user.familyMemberships.map((m) => m.familyId);
  const dcgIds = user.dcgMemberships.map((m) => m.dcgGroupId);
  const items = await prisma.announcement.findMany({
    where: {
      status: "PUBLISHED",
      OR: [
        { audience: "ALL_VERIFIED" },
        { audience: "BOTH_CAMPUSES" },
        { audience: "CAMPUS", campusId: user.campusId ?? "none" },
        { audience: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
        { audience: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
        { audience: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
      ],
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 50,
  });
  return (
    <div>
      <h1 className="text-xl font-bold">Announcements</h1>
      <div className="mt-4 space-y-3">
        {items.length === 0 ? <EmptyState message="No announcements for you yet." /> : items.map((a) => (
          <Card key={a.id} title={(a.isPinned ? "📌 " : "") + a.title}>
            <p className="text-sm text-slate-700">{a.body}</p>
            <p className="mt-1 text-xs text-slate-400">{a.audience.toLowerCase().replaceAll("_", " ")} · {a.createdAt.toISOString().slice(0, 10)}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
