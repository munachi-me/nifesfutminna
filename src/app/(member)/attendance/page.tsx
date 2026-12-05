import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { checkInAction } from "../actions";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; checkedin?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { token, checkedin, error } = await searchParams;

  const records = await prisma.attendanceRecord.findMany({
    where: { userId: actor.id },
    include: { session: { include: { program: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Attendance</h1>
      <p className="text-sm text-slate-600">Your attendance records are private to you and authorized administrators.</p>
      {checkedin ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Check-in recorded.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Check-in failed ({error}).</p> : null}

      <Card title="Check in with event code">
        <form action={checkInAction} className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Event token
            <input name="token" defaultValue={token ?? ""} required className="mt-1 w-72 rounded-md border border-slate-300 p-2 font-mono text-xs" />
          </label>
          <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm font-medium text-white">Check in</button>
        </form>
        <p className="mt-2 text-xs text-slate-400">
          Scan the event QR code to open this page with the token filled in. The token stays the same for the whole event.
        </p>
      </Card>

      <Card title="My attendance history">
        {records.length === 0 ? <EmptyState message="No attendance records yet." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {records.map((record) => (
              <li key={record.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{record.session.program.title}</span>
                <span className="text-slate-500">
                  {record.createdAt.toISOString().slice(0, 16).replace("T", " ")} · {record.markedVia.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
