import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { issueTrainingCompletionAction } from "@/app/admin/actions";
import { listCompletionsForAdmin } from "@/modules/training/training.service";
import { RowActionExternalLink, RowActionMenu } from "@/components/RowActionMenu";
import { scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";

const ERROR_MESSAGES: Record<string, string> = {
  TITLE_REQUIRED: "Enter the training or programme title.",
  MEMBER_NOT_FOUND: "Choose a valid member.",
  MEMBER_CAMPUS_REQUIRED: "That member has no campus assigned.",
  FORBIDDEN: "You do not have permission to issue certificates for that member.",
  PROGRAM_NOT_FOUND: "That program no longer exists.",
  INVALID_DATE: "Enter a valid completion date.",
};

export default async function TrainingRecordsPage({
  searchParams,
}: {
  searchParams: Promise<{ issued?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["members:manage"]) && !can(actor, "system:manage", {})) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have training-record access.</p>;
  }

  const { issued, error } = await searchParams;
  const system = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["members:manage"]);
  const scope = actor.isSuperAdmin ? await superAdminCampusScope() : null;
  const memberWhere = { status: "ACTIVE" as const, ...(system ? {} : { campusId: { in: campusIds.length ? campusIds : ["none"] } }) };
  const completionInclude = {
    user: { select: { id: true, name: true, campus: { select: { name: true } } } },
    program: { select: { title: true } },
  } as const;
  const [members, programs, completions] = scope
    ? await Promise.all([
        scopedFindMany(scope, (db, campusId) => db.user.findMany({
          where: { ...memberWhere, campusId },
          select: { id: true, name: true, campus: { select: { name: true } } },
          orderBy: { name: "asc" },
          take: 1000,
        }), { sort: (a, b) => a.name.localeCompare(b.name), take: 1000 }),
        scopedFindMany(scope, (db, campusId) => db.program.findMany({
          where: { campusId },
          select: { id: true, title: true },
          orderBy: { startsAt: "desc" },
          take: 100,
        }), { sort: (a, b) => a.title.localeCompare(b.title), take: 100 }),
        scopedFindMany(scope, (db, campusId) => db.trainingCompletion.findMany({
          where: { user: { campusId } },
          include: completionInclude,
          orderBy: { completedAt: "desc" },
          take: 200,
        }), { sort: (a, b) => b.completedAt.getTime() - a.completedAt.getTime(), take: 200 }),
      ])
    : await Promise.all([
        prisma.user.findMany({
          where: memberWhere,
          select: { id: true, name: true, campus: { select: { name: true } } },
          orderBy: { name: "asc" },
          take: 1000,
        }),
        prisma.program.findMany({ select: { id: true, title: true }, orderBy: { startsAt: "desc" }, take: 100 }),
        listCompletionsForAdmin(actor),
      ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Programs"
        title="Training records and certificates"
        description="Completion records and verifiable certificates."
        actions={
          <EntityFormDialog
            triggerLabel="Issue completion record"
            triggerIcon="plus"
            title="Issue a completion record"
            description="Choose a member and enter the training title yourself. Cardinal Programs are reference names, not a fixed list."
            action={issueTrainingCompletionAction}
            submitLabel="Issue certificate"
            pendingLabel="Issuing…"
            size="lg"
          >
            <label className="field-label">
              Member
              <select name="userId" required className="field">
                <option value="">Select member</option>
                {members.map((member) => <option key={member.id} value={member.id}>{member.name} · {member.campus?.name ?? "No campus"}</option>)}
              </select>
            </label>
            <label className="field-label">
              Linked program (optional)
              <select name="programId" className="field">
                <option value="">No linked program</option>
                {programs.map((program) => <option key={program.id} value={program.id}>{program.title}</option>)}
              </select>
            </label>
            <label className="field-label">
              Training / programme title
              <input name="title" required placeholder="e.g. Discipleship Training 2026" className="field" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field-label">
                Completed on
                <input name="completedAt" type="date" className="field" />
              </label>
              <label className="field-label">
                Notes (optional)
                <input name="notes" className="field" />
              </label>
            </div>
          </EntityFormDialog>
        }
      />

      {issued ? (
        <Notice tone="success">
          Certificate issued: <span className="font-mono font-bold">{issued}</span>.{" "}
          <Link className="font-semibold underline" href={`/certificates/${issued}`}>Open verification page</Link>
        </Notice>
      ) : null}
      {error ? <Notice tone="error">{ERROR_MESSAGES[error] ?? `Could not issue certificate (${error}).`}</Notice> : null}

      <Card title="Recent certificates" description="Download links are restricted to the member and authorised campus administrators.">
        {completions.length === 0 ? <EmptyState message="No training completions recorded yet." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[960px]">
              <thead>
                <tr><th>Member</th><th>Campus</th><th>Training</th><th>Program</th><th>Completed</th><th>Code</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {completions.map((completion) => (
                  <tr key={completion.id}>

                    <td className="max-w-[15rem]"><span className="block truncate font-semibold text-[var(--app-text)]">{completion.user.name}</span></td>
                    <td>{completion.user.campus?.name ?? "No campus"}</td>
                    <td className="max-w-[18rem]"><span className="block truncate" title={completion.title}>{completion.title}</span></td>
                    <td className="max-w-[15rem]"><span className="block truncate text-[var(--app-text-muted)]" title={completion.program?.title ?? "No linked program"}>{completion.program?.title ?? "—"}</span></td>
                    <td className="whitespace-nowrap text-[var(--app-text-muted)]">{completion.completedAt.toISOString().slice(0, 10)}</td>
                    <td className="whitespace-nowrap font-mono text-xs text-[var(--app-text-muted)]">{completion.certificateCode}</td>
                  <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${completion.user.name} certificate`}>
                        <RowActionExternalLink href={`/api/certificates/${completion.certificateCode}`} icon="download">Download PDF</RowActionExternalLink>
                        <RowActionExternalLink href={`/certificates/${completion.certificateCode}`} icon="eye">Verify certificate</RowActionExternalLink>
                      </RowActionMenu>
                    </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
