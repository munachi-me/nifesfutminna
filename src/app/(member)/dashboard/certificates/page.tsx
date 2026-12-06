import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { listMemberCompletions } from "@/modules/training/training.service";

export default async function MemberCertificates() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const completions = await listMemberCompletions(actor.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Training"
        title="My certificates"
        description="Completion records issued by campus leadership. Download the PDF or share the verification link."
      />
      {completions.length === 0 ? (
        <EmptyState message="No training certificates yet. They appear here after leadership records your completion." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {completions.map((completion) => (
            <Card key={completion.id} title={completion.title} description={`Completed ${completion.completedAt.toLocaleDateString("en-NG", { dateStyle: "long" })}`}>
              <p className="font-mono text-xs text-[var(--app-text-muted)]">{completion.certificateCode}</p>
              <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
                <a className="text-[var(--app-link)] hover:underline" href={`/api/certificates/${completion.certificateCode}`}>Download PDF</a>
                <Link className="text-[var(--app-link)] hover:underline" href={`/certificates/${completion.certificateCode}`}>Verify</Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
