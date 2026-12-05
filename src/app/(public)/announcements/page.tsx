import { prisma } from "@/lib/db/client";
import { EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PublicAnnouncements() {
  const now = new Date();
  const announcements = await prisma.announcement.findMany({
    where: {
      audience: "PUBLIC",
      status: "PUBLISHED",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: { campus: true },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Public announcements</h1>
      <p className="text-sm text-slate-600">Only announcements explicitly published to public visitors appear here.</p>
      {announcements.length === 0 ? <EmptyState message="No public announcements are currently published." /> : (
        <ul className="space-y-3">
          {announcements.map((announcement) => (
            <li key={announcement.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-lg font-semibold">{announcement.isPinned ? "📌 " : ""}{announcement.title}</p>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{announcement.body}</p>
              <p className="mt-3 text-xs text-slate-400">
                {announcement.campus?.name ?? "NIFES FUTMinna"} · {announcement.createdAt.toISOString().slice(0, 10)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
