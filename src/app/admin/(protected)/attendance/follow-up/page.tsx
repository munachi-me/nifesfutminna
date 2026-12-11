import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listSessionsForActor } from "@/modules/attendance/attendance.service";
import { getSessionFollowUp } from "@/modules/attendance/attendance-followup.service";
import { PendingButton } from "@/components/PendingButton";
import { RowActionLink, RowActionMenu } from "@/components/RowActionMenu";

export default async function AttendanceFollowUp({
  searchParams,
}: {
  searchParams: Promise<{ sessionId?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["attendance:manage", "attendance:mark", "attendance:correct"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have attendance management access.</p>;
  }

  const { sessionId } = await searchParams;
  const sessions = await listSessionsForActor(actor);
  const selectedId = sessionId ?? sessions[0]?.id;
  const result = selectedId ? await getSessionFollowUp(actor, selectedId) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Attendance"
        title="Follow-up"
        description="Members who have not checked in, ranked by consecutive absences across recent sessions of the same program."
        actions={<Link className="text-sm font-semibold text-[var(--app-link)] hover:underline" href={`${base}/attendance`}>All sessions</Link>}
      />

      {sessions.length === 0 ? <EmptyState message="No attendance sessions in your scope." /> : (
        <Card title="Choose a session">
          <form method="get" className="flex flex-wrap items-end gap-3">
            <label className="field-label min-w-64 flex-1">
              Session
              <select name="sessionId" defaultValue={selectedId ?? ""} className="field">
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.title ?? session.program.title} · {session.program.startsAt.toISOString().slice(0, 10)}
                  </option>
                ))}
              </select>
            </label>
            <PendingButton label="Show follow-up" pendingLabel="Loading…" />
          </form>
        </Card>
      )}

      {result && !result.ok ? <Notice tone="error">That session is outside your scope or no longer available ({result.reason}).</Notice> : null}

      {result?.ok ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card title="Eligible" description="Active members in scope"><p className="text-3xl font-black text-[var(--app-text)]">{result.eligible}</p></Card>
            <Card title="Checked in" description="Present or excused"><p className="text-3xl font-black text-emerald-600">{result.checkedIn}</p></Card>
            <Card title="Needs follow-up" description="No check-in for this session"><p className="text-3xl font-black text-rose-600">{result.absent.length}</p></Card>
          </div>

          <Card title={result.session.title} description={`${result.session.programTitle} · ${result.session.startsAt.toISOString().slice(0, 16).replace("T", " ")} · ${result.session.scope.toLowerCase()} scope`}>
            {result.absent.length === 0 ? <EmptyState message="Everyone eligible checked in. Nothing to follow up." /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-[var(--app-text-subtle)]">
                    <tr>
                      <th className="px-2 py-2">Member</th>
                      <th className="px-2 py-2">Level</th>
                      <th className="px-2 py-2">Forum / Unit</th>
                      <th className="px-2 py-2">Consecutive absences</th>
                      <th className="px-2 py-2">Last attended</th>
                      <th className="app-action-col"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.absent.map((member) => (
                      <tr key={member.id} className="border-t border-[var(--app-border)]">
                        <td className="px-2 py-2 font-medium text-[var(--app-text)]">{member.name}</td>
                        <td className="px-2 py-2 text-[var(--app-text-muted)]">{member.academicLevel ? `${member.academicLevel}L` : "—"}</td>
                        <td className="px-2 py-2 text-[var(--app-text-muted)]">{member.family ?? member.unit ?? "—"}</td>
                        <td className="px-2 py-2">
                          <span className={member.consecutiveAbsences >= 3 ? "rounded-full bg-rose-50 px-2 py-1 text-xs font-bold text-rose-700" : "text-[var(--app-text-muted)]"}>
                            {member.consecutiveAbsences}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-[var(--app-text-muted)]">{member.lastAttendedAt ? member.lastAttendedAt.toISOString().slice(0, 10) : "Never"}</td>
                        <td className="app-action-cell">
                          <RowActionMenu label={`Actions for ${member.name}`}>
                            <RowActionLink href={`${base}/members/${member.id}`} icon="eye">Open member</RowActionLink>
                          </RowActionMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
