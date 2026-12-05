import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { SettingsTabs } from "@/components/dashboard/SettingsTabs";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { changePasswordAction } from "../../actions";

function formatDate(date: Date): string {
  return date.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default async function SecuritySettings({
  searchParams,
}: {
  searchParams: Promise<{ changed?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const { changed, error } = await searchParams;

  const [sessions, events, statusHistory] = await Promise.all([
    prisma.session.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.securityEvent.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.accountStatusHistory.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Security"
        description="Manage your password and review recent account activity."
        actions={<Link href="/settings" className="btn-secondary">Back to settings</Link>}
      />
      <SettingsTabs
        tabs={[
          { label: "Account", href: "/settings" },
          { label: "Security", href: "/settings/security" },
          { label: "Public profile", href: "/profile" },
        ]}
      />
      {changed ? <Notice tone="success">Password changed. Other sessions were signed out.</Notice> : null}
      {error ? (
        <Notice tone="error">
          {error === "PASSWORD_TOO_SHORT" ? "Choose a password with at least 10 characters." : "Your password could not be changed. Check your current password and try again."}
        </Notice>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Change password" description="Use at least 10 characters. Other active sessions will be signed out.">
          <form action={changePasswordAction} className="grid gap-4">
            <label className="field-label">
              Current password
              <input name="currentPassword" type="password" required autoComplete="current-password" className="field" />
            </label>
            <label className="field-label">
              New password
              <input name="newPassword" type="password" required minLength={10} autoComplete="new-password" className="field" />
            </label>
            <button type="submit" className="btn-primary w-fit">Update password</button>
          </form>
        </Card>

        <Card title="Active sessions" description="Devices currently signed in to your account.">
          {sessions.length === 0 ? <EmptyState message="No active sessions." /> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {sessions.map((session) => (
                <li key={session.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-medium text-slate-800">{session.userAgent ? "Signed-in device" : "Unknown device"}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Started {formatDate(session.createdAt)} · expires {session.expiresAt.toLocaleDateString("en-NG")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent account activity">
          {events.length === 0 ? <EmptyState message="No recent security activity." /> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {events.map((event) => (
                <li key={event.id} className="flex flex-wrap justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span className="capitalize text-slate-700">{event.eventType.toLowerCase().replaceAll("_", " ")}</span>
                  <span className="text-xs text-slate-500">{formatDate(event.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Account status history">
          {statusHistory.length === 0 ? <EmptyState message="No status changes." /> : (
            <ul className="divide-y divide-slate-100 text-sm">
              {statusHistory.map((entry) => (
                <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <span className="text-slate-700">{entry.fromStatus.toLowerCase()} → {entry.toStatus.toLowerCase()}</span>
                  <span className="text-xs text-slate-500">{entry.createdAt.toLocaleDateString("en-NG")}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
