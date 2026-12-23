import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { findFirstAcross } from "@/lib/db/cross-campus";
import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { Card, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { retryEmailAction } from "@/app/admin/actions";

function maskEmail(email: string): string {
  const [local = "", domain] = email.split("@");
  if (!domain) return "—";
  return `${local.slice(0, 2)}${"•".repeat(Math.max(2, Math.min(6, local.length - 2)))}@${domain}`;
}

export default async function EmailDeliveryDetail({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ campusKey?: string }>;
}) {
  await requireSuperAdmin();
  const { recordId } = await params;
  const { campusKey } = await searchParams;
  const key = normalizeCampusKey(campusKey);
  const record = key
    ? await prisma.emailDeliveryRecord.findUnique({ where: { id: recordId } })
    : await findFirstAcross((db) => db.emailDeliveryRecord.findUnique({ where: { id: recordId } }));
  if (!record) notFound();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Communications"
        title="Email delivery record"
        description="Inspect the durable delivery record. Message bodies are stored only to support a controlled retry and are not shown here."
        actions={<Link href="/super-admin/system/email" className="btn-secondary text-xs">All delivery records</Link>}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="Delivery">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Status</dt><dd className="mt-1"><StatusBadge status={record.status} /></dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Recipient</dt><dd className="mt-1 font-medium text-[var(--app-text-secondary)]">{maskEmail(record.toEmail)}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Subject</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{record.subject ?? "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Template</dt><dd className="mt-1 font-mono text-xs text-[var(--app-text-secondary)]">{record.template}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Category</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{record.category ?? "—"}</dd></div>
          </dl>
        </Card>
        <Card title="Provider response">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Attempts</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{record.attempts}/{record.maxAttempts}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Queued</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{record.queuedAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Accepted</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{record.acceptedAt ? record.acceptedAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Last attempt</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{record.lastAttemptAt ? record.lastAttemptAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Provider detail</dt><dd className="mt-1 break-words text-[var(--app-text-secondary)]">{record.error ?? "No provider error recorded."}</dd></div>
          </dl>
        </Card>
      </div>
      {record.status === "FAILED" || record.status === "SKIPPED" ? (
        <Card title="Retry delivery">
          <Notice tone="info">Retry sends the stored message again through the configured provider. The recipient address is not displayed in full.</Notice>
          <form action={retryEmailAction} className="mt-3">
            <input type="hidden" name="returnTo" value={`/super-admin/system/email/${record.id}`} />
            <input type="hidden" name="recordId" value={record.id} />
            {key ? <input type="hidden" name="campusKey" value={key} /> : null}
            <PendingButton label="Retry email" pendingLabel="Sending…" className="text-xs" />
          </form>
        </Card>
      ) : null}
    </div>
  );
}
