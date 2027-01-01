import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getBirthdayTemplateForAdmin } from "@/modules/birthdays/birthday-celebration.service";
import { saveBirthdayTemplateAction } from "@/app/admin/actions";

export default async function BirthdayTemplatePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; version?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) notFound();
  const template = await getBirthdayTemplateForAdmin(actor);
  if (!template) notFound();

  const { saved, error, version } = await searchParams;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const settings = template.settings;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Birthdays"
        title="Flyer message"
        description={`Active version ${template.version}. The official NIFES artwork supplies the date, name, family and message positions; only the shared birthday message is editable here.`}
        actions={<Link href={`${base}/birthdays`} className="btn-secondary px-3 py-1.5 text-xs">Back to birthdays</Link>}
      />

      {saved ? <Notice tone="success">Message version {version} is now active. New flyers use it immediately; existing flyers remain valid until the next Nigerian midnight.</Notice> : null}
      {error ? <Notice tone="error">The message could not be saved ({error}). Check the fields and try again.</Notice> : null}

      <form action={saveBirthdayTemplateAction} className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <input type="hidden" name="returnTo" value={`${base}/birthdays/template`} />
        <input type="hidden" name="eyebrow" value={settings.eyebrow} />
        <input type="hidden" name="greeting" value={settings.greeting} />
        <input type="hidden" name="chapter" value={settings.chapter} />
        <input type="hidden" name="footer" value={settings.footer} />
        <input type="hidden" name="accent" value={settings.accent} />

        <section className="app-panel p-4 sm:p-5">
          <label className="block text-sm">
            <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Birthday message</span>
            <textarea name="message" defaultValue={settings.message} maxLength={240} rows={5} required className="field" />
            <span className="mt-1 block text-[11px] text-[var(--app-text-subtle)]">
              Placed inside the rounded rectangle beneath the family name. Up to 240 characters; long messages shrink and wrap automatically.
            </span>
          </label>
          <div className="mt-4">
            <PendingButton label="Publish message version" pendingLabel="Publishing…" className="btn-primary" />
          </div>
        </section>

        <aside className="space-y-4">
          <section className="app-panel p-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Message preview</p>
            <div className="mt-3 rounded-2xl bg-[#06142e] p-4 ring-1 ring-[#d4a72c]/30">
              <p className="text-center text-xs leading-5 text-[#dbe7ff]/80">{settings.message}</p>
            </div>
          </section>
          <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-4 text-xs leading-5 text-[var(--app-text-muted)]">
            <p className="font-bold text-[var(--app-text)]">How the flyer is made</p>
            <p className="mt-2">The server uses Sharp and locally stored fonts with the clean monthly template. It is deterministic and does not call an AI image service.</p>
            <p className="mt-2">A profile photograph is required. Flyers are PNG, 1080 × 1350, and expire at the next Nigerian midnight after generation.</p>
          </section>
        </aside>
      </form>
    </div>
  );
}
