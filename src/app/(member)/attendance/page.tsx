import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

/** Attendance is private to the member and authorized officers only (spec 8.1). */
export default async function MyAttendance() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const records = await prisma.attendanceRecord.findMany({
    where: { userId: actor.id },
    include: { session: { include: { program: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return (
    <div>
      <h1 className="text-xl font-bold">My attendance</h1>
      <p className="mt-1 text-sm text-slate-600">Scan a session QR code at the venue to check in. Only you and authorized officers can see this page.</p>
      <div className="mt-4 space-y-3">
        {records.length === 0 ? <EmptyState message="No attendance records yet." /> : records.map((r) => (
          <Card key={r.id} title={r.session.program.title}>
            <p className="text-sm text-slate-600">{r.session.title ?? "session"} · {r.createdAt.toISOString().slice(0, 16).replace("T", " ")} · via {r.markedVia.toLowerCase()}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
