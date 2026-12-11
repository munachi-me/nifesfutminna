import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { Card, PageHeader, StatusBadge } from "@/components/ui";
import { isStorageConfigured } from "@/lib/storage";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { superAdminCampusScope } from "@/lib/super-admin/campus-scope";

function Configured({ value }: { value: boolean }) {
  return <StatusBadge status={value ? "ACTIVE" : "DRAFT"} />;
}

export default async function SystemSettingsPage() {
  await requireSuperAdmin();
  const scope = await superAdminCampusScope();

  const checks = [
    { label: "Application URL", value: Boolean(process.env.NEXT_PUBLIC_APP_URL), hint: "NEXT_PUBLIC_APP_URL" },
    { label: "Authentication URL", value: Boolean(process.env.BETTER_AUTH_URL), hint: "BETTER_AUTH_URL" },
    { label: "Authentication secret", value: Boolean(process.env.BETTER_AUTH_SECRET), hint: "BETTER_AUTH_SECRET" },
    { label: "Database", value: Boolean(process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL), hint: "DATABASE_URL_POOLED (runtime) · DATABASE_URL (direct)" },
    { label: "Cloudinary", value: isStorageConfigured(), hint: "CLOUDINARY_CLOUD_NAME · CLOUDINARY_API_KEY · CLOUDINARY_API_SECRET" },
    { label: "Gmail SMTP", value: isEmailConfigured(), hint: "SMTP_HOST · SMTP_PORT · SMTP_USER · SMTP_PASSWORD · EMAIL_FROM" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · configuration"
        title="System settings"
        description="Read-only deployment checks. Secret values are never rendered in the interface; use the environment setup guide to change configuration."
      />

      <Card
        title="Global deployment settings"
        description={`These checks apply to the whole deployment and are not duplicated per campus. Current campus context: ${scope.key ?? "All Campuses"}.`}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {checks.map((check) => (
            <div key={check.label} className="flex items-start justify-between gap-3 rounded-xl border border-[var(--app-border)] p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--app-text-secondary)]">{check.label}</p>
                <p className="mt-0.5 break-words font-mono text-[10px] text-[var(--app-text-muted)]">{check.hint}</p>
              </div>
              <Configured value={check.value} />
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Security rules" description="These invariants are enforced in server-side services.">
          <ul className="space-y-3 text-sm leading-6 text-[var(--app-text-muted)]">
            <li>Tags are identification only; permissions come from active role assignments.</li>
            <li>Every mutation rechecks the active assignment, campus, forum or unit scope and gender restriction.</li>
            <li>Private files require authenticated, scoped access; provider URLs are not authorization.</li>
            <li>The environment Super Administrator is not a member account and cannot be granted through the member UI.</li>
            <li>Only the Super Administrator, campus President and campus Vice President may manage administrative assignments.</li>
          </ul>
        </Card>

        <Card title="Operational guidance" description="Where to go for configuration and verification.">
          <div className="grid gap-2">
            <Link href="/super-admin/system/email" className="rounded-xl border border-[var(--app-border)] px-3 py-2.5 text-sm font-medium text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]">Email delivery status</Link>
            <Link href="/super-admin/system/storage" className="rounded-xl border border-[var(--app-border)] px-3 py-2.5 text-sm font-medium text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]">Storage usage</Link>
            <Link href="/super-admin/system/maintenance" className="rounded-xl border border-[var(--app-border)] px-3 py-2.5 text-sm font-medium text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]">Maintenance tools</Link>
            <Link href="/super-admin/audit" className="rounded-xl border border-[var(--app-border)] px-3 py-2.5 text-sm font-medium text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]">Audit log</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
