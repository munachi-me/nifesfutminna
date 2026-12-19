import Image from "next/image";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { BirthdayFields } from "@/components/birthdays/BirthdayFields";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { updateProfileAction, uploadProfilePhotoAction } from "../actions";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const { error } = await searchParams;
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      tags: { include: { tag: true, campus: { select: { key: true } }, unit: true, family: { include: { identity: true } } } },
      unitMemberships: { where: { status: "ACTIVE" }, include: { unit: true } },
      familyMemberships: { where: { status: "ACTIVE" }, include: { family: { include: { identity: true } } } },
    },
  });
  if (!user) redirect("/login");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Profile"
        title="My profile"
        description="This is how you appear to other members and leaders in the fellowship."
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={user.status} />
            <Link href="/settings" className="btn-secondary">Account settings</Link>
          </div>
        }
      />
      {error ? <Notice tone="error">{error === "UPLOAD_FAILED" ? "The photo could not be uploaded. Choose a JPEG, PNG or WebP image and try again." : "That change could not be saved. Check the form and try again."}</Notice> : null}

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Card title="About you">
            <div className="flex flex-wrap items-start gap-5">
              {user.photoFileId ? (
                <Image src={`/api/files/${user.photoFileId}`} alt="Your profile photo" width={88} height={88} unoptimized className="h-20 w-20 rounded-xl object-cover ring-1 ring-slate-200" />
              ) : (
                <div className="grid h-20 w-20 place-items-center rounded-xl bg-slate-100 text-sm font-bold text-slate-400">Photo</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-bold tracking-tight text-slate-900">{user.name}</p>
                <p className="mt-0.5 text-sm text-slate-500">{user.campus?.name ?? "Campus not set"} · {user.department ?? "Department not set"}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{user.academicLevel ? `${user.academicLevel}L` : "Level not set"}</span>
                  {user.familyMemberships[0] ? <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{user.familyMemberships[0].family.identity.name} forum</span> : null}
                  {user.unitMemberships.map((membership) => (
                    <span key={membership.id} className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">{membership.unit.name}</span>
                  ))}
                </div>
              </div>
            </div>
            {user.tags.length > 0 ? (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Designations</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {user.tags.map((tag) => (
                    <span key={tag.id} className="rounded-full bg-[var(--app-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-link)]">
                      {displayUserTag(tag)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

          <Card title="Edit details" description="Email and campus are managed separately. Academic level changes are recorded in your profile history.">
            <form action={updateProfileAction} className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="returnTo" value="/profile" />
              <label className="field-label sm:col-span-2">
                Full name
                <input name="name" required minLength={2} maxLength={120} defaultValue={user.name} className="field" />
              </label>
              <label className="field-label">
                Phone
                <input name="phone" type="tel" defaultValue={user.phone ?? ""} className="field" />
              </label>
              <label className="field-label">
                Location
                <input name="location" defaultValue={user.location ?? ""} className="field" />
              </label>
              <label className="field-label">
                Department
                <input name="department" defaultValue={user.department ?? ""} className="field" />
              </label>
              <label className="field-label">
                Academic level
                <select name="academicLevel" defaultValue={user.academicLevel ?? ""} className="field">
                  <option value="">Select</option>
                  {["100", "200", "300", "400", "500"].map((level) => <option key={level} value={level}>{level}L</option>)}
                </select>
              </label>
              <div className="sm:col-span-2">
                <BirthdayFields defaultDay={user.birthdayDay} defaultMonth={user.birthdayMonth} />
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm sm:col-span-2">
                <input name="birthdayVisible" type="checkbox" defaultChecked={user.birthdayVisible} className="mt-0.5" />
                <span>
                  <span className="block font-semibold text-slate-800">Show my birthday to other members</span>
                  <span className="mt-0.5 block text-xs text-slate-500">Turn this off to stay out of birthday lists while still receiving your own greeting.</span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm sm:col-span-2">
                <input name="birthdayPublic" type="checkbox" defaultChecked={user.birthdayPublic} className="mt-0.5" />
                <span>
                  <span className="block font-semibold text-slate-800">Include my birthday flyer on the public birthday page</span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    On your birthday, your name, photograph, campus, forum and unit may appear on a public NIFES birthday flyer. This is on by default; turn it off to opt out. <Link href="/privacy#birthdays-and-public-flyers" className="underline">Read the privacy notice</Link>.
                  </span>
                </span>
              </label>
              <div className="sm:col-span-2">
                <PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary" />
              </div>
            </form>
          </Card>
        </div>

        <aside className="min-w-0 space-y-5">
          <Card title="Profile photo">
            <form action={uploadProfilePhotoAction} encType="multipart/form-data" className="space-y-3">
              <input type="hidden" name="returnTo" value="/profile" />
              <OptimizedFileInput name="photo" profile="PROFILE_PHOTO" accept="image/jpeg,image/png,image/webp" required className="block w-full min-w-0 max-w-full text-sm" />
              <PendingButton label="Upload photo" pendingLabel="Uploading…" className="btn-secondary w-full" />
            </form>
            <p className="mt-3 text-xs leading-5 text-slate-500">JPEG, PNG or WebP. Images are resized and compressed before upload.</p>
          </Card>
          <Card title="Account">
            <dl className="space-y-3 text-sm">
              <div><dt className="text-slate-500">Email</dt><dd className="mt-0.5 truncate font-medium text-slate-900">{user.email}</dd></div>
              <div><dt className="text-slate-500">Campus</dt><dd className="mt-0.5 font-medium text-slate-900">{user.campus?.name ?? "Not set"}</dd></div>
              <div><dt className="text-slate-500">Matric number</dt><dd className="mt-0.5 font-medium text-slate-900">{user.matricNumber ?? "Optional, not provided"}</dd></div>
              <div><dt className="text-slate-500">Birthday</dt><dd className="mt-0.5 font-medium text-slate-900">{user.birthdayDay && user.birthdayMonth ? `${user.birthdayDay} ${["January","February","March","April","May","June","July","August","September","October","November","December"][user.birthdayMonth - 1]}` : "Not set"}{user.birthdayDay && user.birthdayMonth ? user.birthdayVisible ? "" : " · private" : ""}</dd></div>
            </dl>
            <Link href="/settings/security" className="mt-4 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">Password and security →</Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
