import { redirect } from "next/navigation";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { SubmitButton } from "@/components/auth/AuthFields";
import { getActiveAuthSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { uploadProfilePhotoAction } from "./actions";

const ERROR_MESSAGES: Record<string, string> = {
  PHOTO_REQUIRED: "Choose a profile picture before continuing.",
  PHOTO_INVALID: "That file is not a valid image. Use a JPG, PNG or WebP under 5 MB.",
};

export const metadata = {
  title: "Add your profile photo",
  description: "Complete your NIFES FUTMinna profile before opening the member dashboard.",
  robots: { index: false, follow: false },
};

export default async function CompleteProfile({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const active = await getActiveAuthSession();
  if (!active) redirect("/login");
  const session = active.session;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, emailVerified: true, photoFileId: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") redirect("/login");
  if (!user.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(user.email)}`);
  if (user.photoFileId) redirect("/dashboard");

  return (
    <AuthShell
      eyebrow="One required step"
      title="Add your profile photo."
      intro="Every NIFES FUTMinna member needs a clear profile photo. Unit and family leaders use it to recognise you, and it appears on your member cards."
      footer={<p>Your account is active. Upload a photo to open the member dashboard.</p>}
    >
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Upload failed. Please try again."}</AuthNotice> : null}
      <form action={uploadProfilePhotoAction} className="space-y-5">
        <div>
          <label htmlFor="complete-photo" className="auth-label">
            Profile picture <span className="font-medium normal-case tracking-normal text-[#6c6570]">(required, max 5 MB)</span>
          </label>
          <OptimizedFileInput
            id="complete-photo"
            name="photo"
            profile="PROFILE_PHOTO"
            accept="image/jpeg,image/png,image/webp"
            required
            className="block w-full rounded-xl border border-dashed border-[#111016]/25 bg-white/70 px-4 py-3 text-sm text-[#5c5661] file:mr-3 file:rounded-full file:border-0 file:bg-[#111016] file:px-4 file:py-2 file:text-xs file:font-extrabold file:text-white hover:border-[#c2186f]"
          />
          <p className="mt-2 text-xs leading-5 text-[#6c6570]">
            Use a clear face photo. JPG, PNG or WebP only. The image is optimised before upload and shown on your member profile, directory card and public leadership card where applicable.
          </p>
        </div>
        <SubmitButton label="Upload and continue" pendingLabel="Uploading…" />
      </form>
    </AuthShell>
  );
}
