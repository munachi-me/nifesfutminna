import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { changePasswordAction } from "../../actions";

export default async function SecuritySettings({
  searchParams,
}: {
  searchParams: Promise<{ changed?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { changed, error } = await searchParams;

  const [sessions, events, statusHistory] = await Promise.all([
    prisma.session.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.securityEvent.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.accountStatusHistory.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Security settings</h1>
      {changed ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Password changed. Other sessions were revoked.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Password change failed ({error}).</p> : null}

      <Card title="Change password">
        <form action={changePasswordAction} className="grid gap-3 sm:max-w-md">
          <label className="block text-sm">
            Current password
            <input name="currentPassword" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            New password (min 10 characters)
            <input name="newPassword" type="password" required minLength={10} autoComplete="new-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <button className="w-fit rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm font-medium text-white">Update password</button>
        </form>
      </Card>

      <Card title="Active sessions">
        {sessions.length === 0 ? <EmptyState message="No sessions." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {sessions.map((session) => (
              <li key={session.id} className="py-2">
                <p className="font-mono text-xs">{session.ipAddress ?? "unknown IP"}</p>
                <p className="text-xs text-slate-500">
                  Created {session.createdAt.toISOString().slice(0, 16).replace("T", " ")} · expires{" "}
                  {session.expiresAt.toISOString().slice(0, 10)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recent security events">
        {events.length === 0 ? <EmptyState message="No security events recorded." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex justify-between gap-2 py-2">
                <span>{event.eventType.toLowerCase().replaceAll("_", " ")}</span>
                <span className="text-xs text-slate-500">{event.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Account status history">
        {statusHistory.length === 0 ? <EmptyState message="No status changes." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {statusHistory.map((entry) => (
              <li key={entry.id} className="flex justify-between gap-2 py-2">
                <span>{entry.fromStatus} → {entry.toStatus}</span>
                <span className="text-xs text-slate-500">{entry.createdAt.toISOString().slice(0, 10)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
