import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getBirthdayTemplateForAdmin } from "@/modules/birthdays/birthday-celebration.service";
import { saveBirthdayTemplateAction } from "@/app/admin/actions";
import { BIRTHDAY_ACCENTS } from "@/modules/birthdays/birthday-flyer";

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
        title="Flyer template"
        description={`Active design version ${template.version}. Saving a new version queues every current-year flyer for regeneration; already-published flyers stay visible until their replacement is ready.`}
        actions={<Link href={`${base}/birthdays`} className="btn-secondary px-3 py-1.5 text-xs">Back to birthdays</Link>}
      />

      {saved ? <Notice tone="success">Template version {version} is now active. Flyers will regenerate on the next scheduled run or when an administrator clicks Generate.</Notice> : null}
      {error ? <Notice tone="error">The template could not be saved ({error}). Check the fields and try again.</Notice> : null}

      <form action={saveBirthdayTemplateAction} className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <input type="hidden" name="returnTo" value={`${base}/birthdays/template`} />
        <section className="app-panel p-4 sm:p-5">
          <div className="grid gap-4">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Eyebrow</span>
              <input name="eyebrow" defaultValue={settings.eyebrow} maxLength={48} required className="field" />
              <span className="mt-1 block text-[11px] text-[var(--app-text-subtle)]">Small line above the celebrant&apos;s name. Maximum 48 characters.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Greeting</span>
              <input name="greeting" defaultValue={settings.greeting} maxLength={40} required className="field" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Message</span>
              <textarea name="message" defaultValue={settings.message} maxLength={180} rows={3} required className="field" />
              <span className="mt-1 block text-[11px] text-[var(--app-text-subtle)]">Two short lines work best. Maximum 180 characters.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Chapter identification</span>
              <input name="chapter" defaultValue={settings.chapter} maxLength={40} required className="field" />
              <span className="mt-1 block text-[11px] text-[var(--app-text-subtle)]">Appears under NIFES FUTMINNA on the flyer. Maximum 40 characters.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Footer</span>
              <input name="footer" defaultValue={settings.footer} maxLength={72} required className="field" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">Accent colour</span>
              <select name="accent" defaultValue={settings.accent} className="field">
                {BIRTHDAY_ACCENTS.map((accent) => (
                  <option key={accent.value} value={accent.value}>{accent.label}</option>
                ))}
              </select>
              <span className="mt-1 block text-[11px] text-[var(--app-text-subtle)]">Used for the photo frame, heading rule and designation. Approved NIFES celebration palette only.</span>
            </label>
            <div>
              <PendingButton label="Publish template version" pendingLabel="Publishing…" className="btn-primary" />
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="app-panel p-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Current preview text</p>
            <div className="mt-3 rounded-2xl bg-[#06142e] p-4 text-center ring-1 ring-[#d4a72c]/30">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.18em]" style={{ color: settings.accent }}>{settings.eyebrow}</p>
              <p className="mt-2 font-display text-xl font-extrabold text-white">Chiamaka Adaeze</p>
              <p className="mt-2 text-xs leading-5 text-[#dbe7ff]/80">{settings.message}</p>
              <p className="mt-3 text-[9px] font-bold uppercase tracking-[0.16em] text-white/80">{settings.chapter} · {settings.footer}</p>
            </div>
          </section>
          <section className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-4 text-xs leading-5 text-[var(--app-text-muted)]">
            <p className="font-bold text-[var(--app-text)]">How publication works</p>
            <p className="mt-2">Eligible members receive a flyer automatically on their birthday (Africa/Lagos). Members can opt out from their privacy settings. Administrators can regenerate, publish, hide or exclude individual flyers from the birthday page.</p>
            <p className="mt-2">The flyer is 1080 × 1350 and is available as PNG or JPG. Text is embedded at generation time; only the fields on this page are configurable.</p>
          </section>
        </aside>
      </form>
    </div>
  );
}
