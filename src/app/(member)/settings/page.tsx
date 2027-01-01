import Image from "next/image";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { BirthdayFields } from "@/components/birthdays/BirthdayFields";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { SettingsTabs } from "@/components/dashboard/SettingsTabs";
import { PwaInstallCard } from "@/components/pwa/PwaInstallCard";
import { WebPushToggle } from "@/components/pwa/WebPushToggle";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import {
  requestAccountDeletionAction,
  updateNotificationPreferencesAction,
  updateProfileAction,
  uploadProfilePhotoAction,
  withdrawAccountDeletionAction,
} from "../actions";

const LEVELS = ["100", "200", "300", "400", "500"] as const;

function noticeFor(params: { error?: string }) {
  switch (params.error) {
    case "CONFIRM_REQUIRED":
      return { tone: "error" as const, text: "Confirm that you understand the request requires review." };
    case "ALREADY_PENDING":
      return { tone: "error" as const, text: "You already have a pending deletion request." };
    case "INVALID_NAME":
      return { tone: "error" as const, text: "Enter a name between 2 and 120 characters." };
    case "INVALID_LEVEL":
      return { tone: "error" as const, text: "Choose a valid academic level." };
    case "INVALID_BIRTHDAY":
      return { tone: "error" as const, text: "Choose a valid birth day for the selected month." };
    case "NO_FILE":
      return { tone: "error" as const, text: "Choose an image before uploading." };
    default:
      return params.error ? { tone: "error" as const, text: "That change could not be saved. Please try again." } : null;
  }
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; preferences?: string; deletion?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const params = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      notificationPreference: true,
      accountDeletionRequests: { orderBy: { requestedAt: "desc" }, take: 1, include: { decidedBy: { select: { name: true } } } },
    },
  });
  if (!user) redirect("/login");

  const preference = user.notificationPreference ?? {
    emailEnabled: true,
    inAppEnabled: true,
    pushEnabled: true,
    applicationUpdates: true,
    announcementUpdates: true,
    programUpdates: true,
    attendanceUpdates: true,
    serviceUpdates: true,
    birthdayUpdates: true,
  };
  const deletion = user.accountDeletionRequests[0];
  const notice = noticeFor(params);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Manage your profile, account security, notifications and personal data."
        actions={<StatusBadge status={user.status} />}
      />
      <SettingsTabs
        tabs={[
          { label: "Account", href: "/settings" },
          { label: "Security", href: "/settings/security" },
          { label: "Public profile", href: "/profile" },
        ]}
      />

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Card
            title="Profile details"
            description="These details help leaders and members know you. Your username, email and campus are managed separately."
          >
            <form action={updateProfileAction} className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="returnTo" value="/settings" />
              <label className="field-label sm:col-span-2">
                Full name
                <input name="name" required minLength={2} maxLength={120} defaultValue={user.name} className="field" />
              </label>
              <label className="field-label">
                Username
                <input value={user.username ? `@${user.username}` : "Not set"} readOnly disabled className="field bg-slate-50 text-slate-500" />
              </label>
              <label className="field-label">
                Email
                <input value={user.email} readOnly disabled className="field bg-slate-50 text-slate-500" />
              </label>
              <label className="field-label">
                Campus
                <input value={user.campus?.name ?? "Not selected"} readOnly disabled className="field bg-slate-50 text-slate-500" />
              </label>
              <label className="field-label">
                Phone
                <input name="phone" type="tel" defaultValue={user.phone ?? ""} className="field" />
              </label>
              <label className="field-label">
                Gender
                <input value={user.gender === "MALE" ? "Male" : user.gender === "FEMALE" ? "Female" : "Not set"} readOnly disabled className="field bg-slate-50 text-slate-500" />
              </label>
              <label className="field-label">
                Department
                <input name="department" defaultValue={user.department ?? ""} className="field" />
              </label>
              <label className="field-label">
                Academic level
                <select name="academicLevel" defaultValue={user.academicLevel ?? ""} className="field">
                  <option value="">Select level</option>
                  {LEVELS.map((level) => (
                    <option key={level} value={level}>{level}L</option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Location
                <input name="location" defaultValue={user.location ?? ""} className="field" />
              </label>
              <div className="sm:col-span-2">
                <BirthdayFields defaultDay={user.birthdayDay} defaultMonth={user.birthdayMonth} />
              </div>
              <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm sm:col-span-2">
                <input name="birthdayVisible" type="checkbox" defaultChecked={user.birthdayVisible} className="mt-0.5" />
                <span>
                  <span className="block font-semibold text-slate-800">Show my birthday to other members</span>
                  <span className="mt-0.5 block text-xs text-slate-500">When off, you will not appear in birthday lists or “Who shares my birthday?” results. You can still receive your own birthday greeting.</span>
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
                <PendingButton label="Save profile" pendingLabel="Saving…" className="btn-primary" />
              </div>
            </form>
            <p className="mt-3 text-xs text-slate-500">
              Changing your academic level does not automatically move you to another forum. Forum reassignment is handled by authorized leadership.
            </p>
          </Card>

          <Card title="Profile photo" description="A clear photo helps forum and unit leaders identify you.">
            <div className="flex flex-wrap items-center gap-4">
              {user.photoFileId ? (
                <Image
                  src={`/api/files/${user.photoFileId}`}
                  alt="Your profile photo"
                  width={72}
                  height={72}
                  unoptimized
                  className="h-18 w-18 rounded-xl object-cover ring-1 ring-slate-200"
                />
              ) : (
                <div className="grid h-18 w-18 place-items-center rounded-xl bg-slate-100 text-sm font-bold text-slate-400">Photo</div>
              )}
              <form action={uploadProfilePhotoAction} encType="multipart/form-data" className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="returnTo" value="/settings" />
                <label className="btn-secondary cursor-pointer">
                  Choose image
                  <OptimizedFileInput name="photo" profile="PROFILE_PHOTO" accept="image/jpeg,image/png,image/webp" required className="sr-only" />
                </label>
                <PendingButton label="Upload photo" pendingLabel="Uploading…" className="btn-primary" />
              </form>
            </div>
            <p className="mt-3 text-xs text-slate-500">JPEG, PNG or WebP. Images are resized and compressed before upload.</p>
          </Card>

          <Card
            id="notifications"
            title="Notifications"
            description="Choose how the fellowship reaches you. Essential account and security notices are always delivered."
          >
            <form action={updateNotificationPreferencesAction} className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                  <input name="inAppEnabled" type="checkbox" defaultChecked={preference.inAppEnabled} className="mt-0.5" />
                  <span>
                    <span className="block font-semibold text-slate-800">In-app notifications</span>
                    <span className="mt-0.5 block text-xs text-slate-500">Show updates in your notification centre.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm">
                  <input name="emailEnabled" type="checkbox" defaultChecked={preference.emailEnabled} className="mt-0.5" />
                  <span>
                    <span className="block font-semibold text-slate-800">Email notifications</span>
                    <span className="mt-0.5 block text-xs text-slate-500">Send important updates to your email address.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm sm:col-span-2">
                  <input name="pushEnabled" type="checkbox" defaultChecked={preference.pushEnabled} className="mt-0.5" />
                  <span>
                    <span className="block font-semibold text-slate-800">Device push notifications</span>
                    <span className="mt-0.5 block text-xs text-slate-500">Send routine updates to installed devices. Security and account notices are always delivered.</span>
                  </span>
                </label>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Update categories</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {[
                    ["applicationUpdates", "Membership applications", preference.applicationUpdates],
                    ["announcementUpdates", "Announcements", preference.announcementUpdates],
                    ["programUpdates", "Programs and events", preference.programUpdates],
                    ["attendanceUpdates", "Attendance notices", preference.attendanceUpdates],
                    ["serviceUpdates", "Service requests", preference.serviceUpdates],
                    ["birthdayUpdates", "Birthdays", preference.birthdayUpdates],
                  ].map(([name, label, checked]) => (
                    <label key={String(name)} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                      <input name={String(name)} type="checkbox" defaultChecked={Boolean(checked)} />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <PendingButton label="Save preferences" pendingLabel="Saving…" className="btn-primary" />
            </form>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <WebPushToggle />
              <PwaInstallCard />
            </div>
          </Card>

          <Card
            id="account-deletion"
            title="Account deletion"
            description="Request permanent removal of your account. This requires administrative review and is never immediate."
          >
            {deletion ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Latest request</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Submitted {deletion.requestedAt.toLocaleDateString("en-NG")}
                      {deletion.decidedAt ? ` · decided ${deletion.decidedAt.toLocaleDateString("en-NG")}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={deletion.status} />
                </div>
                {deletion.reason ? <p className="mt-3 text-sm text-slate-600"><span className="font-medium">Reason:</span> {deletion.reason}</p> : null}
                {deletion.decisionNote ? (
                  <p className="mt-2 text-sm text-slate-600"><span className="font-medium">Reviewer note:</span> {deletion.decisionNote}</p>
                ) : null}
                {deletion.status === "PENDING" ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <p className="text-xs text-slate-500">Your account remains active while this request is reviewed.</p>
                    <form action={withdrawAccountDeletionAction}>
                      <PendingButton label="Withdraw request" pendingLabel="Withdrawing…" className="btn-secondary" />
                    </form>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="text-sm leading-6 text-slate-600">
                You can ask for your account to be deleted. An authorized administrator will review the request first. If approved, your personal details are removed or anonymised while required attendance and operational records are preserved.
              </p>
            )}

            {!deletion || deletion.status !== "PENDING" ? (
              <form action={requestAccountDeletionAction} className="mt-5 space-y-4">
                <label className="field-label">
                  Reason (optional)
                  <textarea name="reason" rows={3} placeholder="Tell us why you want to leave" className="field" />
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <input name="confirm" type="checkbox" required className="mt-0.5" />
                  <span>
                    I understand this is a request, not an immediate deletion. An administrator must review it, and my account will remain active until a decision is made.
                  </span>
                </label>
                <PendingButton
                  label="Request account deletion"
                    pendingLabel="Submitting request…"
                  className="btn-danger-soft"
                />
              </form>
            ) : null}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card title="Account summary">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Name</dt>
                <dd className="text-right font-medium text-slate-900">{user.name}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Email</dt>
                <dd className="max-w-44 truncate text-right font-medium text-slate-900">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Campus</dt>
                <dd className="text-right font-medium text-slate-900">{user.campus?.name ?? "Not selected"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Level</dt>
                <dd className="text-right font-medium text-slate-900">{user.academicLevel ? `${user.academicLevel}L` : "Not set"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Matric number</dt>
                <dd className="text-right font-medium text-slate-900">{user.matricNumber ?? "Optional, not provided"}</dd>
              </div>
            </dl>
            <Link href="/settings/security" className="mt-4 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
              Password and security →
            </Link>
          </Card>

          <Card title="Your data">
            <div className="space-y-3 text-sm leading-6 text-slate-600">
              <p>Your contact details are visible only to you and authorized leaders, except that a Main House executive phone number is public. Other members can see your name, campus, department, level, forum and unit memberships.</p>
              <p>Attendance records are private to you and authorized administrators. Historical operational records are kept when an account is deleted so reports remain accurate.</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <Link href="/privacy" className="font-semibold text-[var(--app-link)] hover:underline">Privacy policy</Link>
              <Link href="/terms" className="font-semibold text-[var(--app-link)] hover:underline">Terms</Link>
            </div>
          </Card>

          <Card title="Need help?">
            <p className="text-sm leading-6 text-slate-600">
              Contact the campus leadership if you need help with your account or a membership decision.
            </p>
            <Link href="/contact" className="mt-3 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
              Contact the fellowship →
            </Link>
          </Card>
        </aside>
      </div>

    </div>
  );
}
