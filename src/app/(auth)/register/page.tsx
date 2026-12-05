import Link from "next/link";
import { BrandMark } from "@/components/Brand";
import { registerAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  REQUIRED_FIELDS: "Please complete every required field.",
  PASSWORD_TOO_SHORT: "Password must be at least 10 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  GENDER_REQUIRED: "Select your gender.",
  LEVEL_REQUIRED: "Select your academic level.",
  CAMPUS_REQUIRED: "Select your campus.",
  REGISTRATION_FAILED: "Registration failed. The email may already be in use.",
};

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,rgb(59_59_152_/_0.12),transparent_32rem),radial-gradient(circle_at_bottom_right,rgb(233_30_140_/_0.08),transparent_28rem)] px-4 py-12">
      <div className="w-full max-w-2xl">
        <Link href="/" className="mx-auto mb-6 flex w-fit items-center gap-3">
          <BrandMark size={44} />
          <span>
            <span className="block font-bold tracking-tight text-slate-900">NIFES FUTMinna</span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500">Join the fellowship</span>
          </span>
        </Link>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_30px_80px_-40px_rgb(15_23_42_/_0.45)] sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create your account</h1>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            General membership activates immediately. No email verification or administrator approval is required.
          </p>

          {error ? (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}
            </p>
          ) : null}

          <form action={registerAction} encType="multipart/form-data" className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="field-label sm:col-span-2">
              Full name
              <input name="name" required className="field" />
            </label>
            <label className="field-label">
              Email
              <input name="email" type="email" required autoComplete="email" className="field" />
            </label>
            <label className="field-label">
              Password
              <input name="password" type="password" required minLength={10} autoComplete="new-password" placeholder="At least 10 characters" className="field" />
            </label>
            <label className="field-label">
              Phone
              <input name="phone" required className="field" />
            </label>
            <label className="field-label">
              Gender
              <select name="gender" required className="field">
                <option value="">Select</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
            </label>
            <label className="field-label">
              Campus
              <select name="campus" required className="field">
                <option value="">Select</option>
                <option value="GK">Gidan Kwano (GK)</option>
                <option value="BOSSO">Bosso</option>
              </select>
            </label>
            <label className="field-label">
              Academic level
              <select name="level" required className="field">
                <option value="">Select</option>
                <option value="100">100L</option>
                <option value="200">200L</option>
                <option value="300">300L</option>
                <option value="400">400L</option>
                <option value="500">500L</option>
              </select>
            </label>
            <label className="field-label">
              Department
              <input name="department" required className="field" />
            </label>
            <label className="field-label">
              Location (hostel or lodge)
              <input name="location" required className="field" />
            </label>
            <label className="field-label">
              Matric number <span className="font-normal text-slate-400">(optional)</span>
              <input name="matricNumber" className="field" />
            </label>
            <label className="field-label">
              Profile picture <span className="font-normal text-slate-400">(optional, max 5 MB)</span>
              <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1.5 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand" />
            </label>
            <button type="submit" className="btn-primary sm:col-span-2">Create account</button>
          </form>

          <p className="mt-5 text-sm text-slate-600">
            Already registered?{" "}
            <Link className="font-semibold text-brand hover:text-brand-dark" href="/login">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
