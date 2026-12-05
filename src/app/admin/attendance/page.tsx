import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminAttendance() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const sessions = await prisma.attendanceSession.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { program: true, _count: { select: { records: true, corrections: true } } },
  });
  return (
    <div>
      <h1 className="text-xl font-bold">Attendance sessions</h1>
      <div className="mt-4 space-y-3">
        {sessions.length === 0 ? <EmptyState message="No attendance sessions yet." /> : sessions.map((s) => (
          <Card key={s.id} title={s.title ?? s.program.title}>
            <p className="text-sm text-slate-600">{s.status.toLowerCase()} · window {s.windowStart.toISOString().slice(0, 16).replace("T", " ")} → {s.windowEnd.toISOString().slice(0, 16).replace("T", " ")} · {s._count.records} check-ins · {s._count.corrections} corrections</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
