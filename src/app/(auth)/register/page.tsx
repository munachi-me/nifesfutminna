import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { getAnyAuthSession } from "@/lib/auth/server";
import { PasswordField, SubmitButton } from "@/components/auth/AuthFields";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { logoutAction, registerAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  REQUIRED_FIELDS: "Please complete every required field.",
  PASSWORD_TOO_SHORT: "Password must be at least 10 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  GENDER_REQUIRED: "Select your gender.",
  LEVEL_REQUIRED: "Select your academic level.",
  CAMPUS_REQUIRED: "Select your campus.",
  REGISTRATION_FAILED: "Registration failed. The email may already be in use.",
  PHOTO_REQUIRED: "Upload a profile picture. It is required before you can join.",
  PHOTO_INVALID: "That profile picture is not valid. Use a JPG, PNG or WebP image under 5 MB.",
  ALREADY_SIGNED_IN: "This browser is already signed in. Sign out before creating another account.",
};

export const metadata = {
  title: "Create an account",
  description: "Join NIFES FUTMinna at Gidan Kwano or Bosso.",
  robots: { index: false, follow: false },
};

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const existingSession = await getAnyAuthSession();

  if (existingSession) {
    return (
      <AuthShell
        eyebrow="Already signed in"
        title="This browser has an active session."
        intro="To protect the signed-in member, registration cannot replace an existing session. Sign out first if you want to create a different account."
        footer={
          <p>
            Return to your{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/dashboard">
              member dashboard
            </Link>
            .
          </p>
        }
      >
        <AuthNotice tone="info">
          You are signed in as {existingSession.session.user.name ?? existingSession.session.user.email}. Sign out before creating another account.
        </AuthNotice>
        <form action={logoutAction} className="mt-5">
          <button type="submit" className="public-btn public-btn-dark">Sign out</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      wide
      eyebrow="Join the fellowship"
      title="Create your account."
      intro="Join NIFES FUTMinna at GK or Bosso. Create your account, then verify your email with the 6-digit code we send you."
      footer={
        <p>
          Already registered?{" "}
          <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/login">
            Log in
          </Link>
        </p>
      }
    >
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}</AuthNotice> : null}

      <form action={registerAction} className="space-y-8">
        <fieldset className="space-y-5">
          <legend className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#b01360]">Your details</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="register-name" className="auth-label">
                Full name
              </label>
              <input id="register-name" name="name" required autoComplete="name" className="auth-input" />
            </div>
            <div>
              <label htmlFor="register-email" className="auth-label">
                Email
              </label>
              <input id="register-email" name="email" type="email" required autoComplete="email" className="auth-input" />
            </div>
            <div>
              <label htmlFor="register-phone" className="auth-label">
                Phone
              </label>
              <input id="register-phone" name="phone" type="tel" inputMode="tel" required autoComplete="tel" className="auth-input" />
            </div>
            <div>
              <label htmlFor="register-gender" className="auth-label">
                Gender
              </label>
              <select id="register-gender" name="gender" required className="auth-input">
                <option value="">Select</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <PasswordField
                name="password"
                label="Password"
                autoComplete="new-password"
                minLength={10}
                placeholder="At least 10 characters"
                hint="Use at least 10 characters. A longer passphrase is easier to remember and harder to guess."
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-5">
          <legend className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#b01360]">Campus and study</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="register-campus" className="auth-label">
                Campus
              </label>
              <select id="register-campus" name="campus" required className="auth-input">
                <option value="">Select</option>
                <option value="GK">Gidan Kwano (GK)</option>
                <option value="BOSSO">Bosso</option>
              </select>
            </div>
            <div>
              <label htmlFor="register-level" className="auth-label">
                Academic level
              </label>
              <select id="register-level" name="level" required className="auth-input">
                <option value="">Select</option>
                <option value="100">100L</option>
                <option value="200">200L</option>
                <option value="300">300L</option>
                <option value="400">400L</option>
                <option value="500">500L</option>
              </select>
            </div>
            <div>
              <label htmlFor="register-department" className="auth-label">
                Department
              </label>
              <input id="register-department" name="department" required className="auth-input" />
            </div>
            <div>
              <label htmlFor="register-location" className="auth-label">
                Location (hostel or lodge)
              </label>
              <input id="register-location" name="location" required className="auth-input" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="register-matric" className="auth-label">
                Matric number <span className="font-medium normal-case tracking-normal text-[#6c6570]">(optional)</span>
              </label>
              <input id="register-matric" name="matricNumber" className="auth-input" />
            </div>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#b01360]">Profile picture</legend>
          <label htmlFor="register-photo" className="auth-label">
            Upload a photo <span className="font-medium normal-case tracking-normal text-[#6c6570]">(required, max 5 MB)</span>
          </label>
          <OptimizedFileInput
            id="register-photo"
            name="photo"
            profile="PROFILE_PHOTO"
            accept="image/jpeg,image/png,image/webp"
            required
            className="block w-full rounded-xl border border-dashed border-[#111016]/25 bg-white/70 px-4 py-3 text-sm text-[#5c5661] file:mr-3 file:rounded-full file:border-0 file:bg-[#111016] file:px-4 file:py-2 file:text-xs file:font-extrabold file:text-white hover:border-[#c2186f]"
          />
          <p className="text-xs leading-5 text-[#6c6570]">
            A clear face photo is required. It helps unit and family leaders recognise you. JPG, PNG or WebP only; maximum 5 MB.
          </p>
        </fieldset>

        <SubmitButton label="Create account" pendingLabel="Creating account…" />
        <p className="text-xs leading-5 text-[#6c6570]">
          After creating your account, check your inbox for a 6-digit verification code. If you do not see it, check your spam or promotions folder.
        </p>
      </form>
    </AuthShell>
  );
}
