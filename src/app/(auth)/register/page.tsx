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
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">
        General membership activates immediately. No email verification or administrator approval is required.
      </p>
      {error ? (
        <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
          {ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}
        </p>
      ) : null}
      <form action={registerAction} encType="multipart/form-data" className="mt-6 space-y-3">
        <label className="block text-sm">
          Full name
          <input name="name" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <label className="block text-sm">
          Email
          <input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <label className="block text-sm">
          Password (min 10 characters)
          <input name="password" type="password" required minLength={10} autoComplete="new-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Phone
            <input name="phone" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Gender
            <select name="gender" required className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Select</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </label>
          <label className="block text-sm">
            Campus
            <select name="campus" required className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Select</option>
              <option value="GK">Gidan Kwano (GK)</option>
              <option value="BOSSO">Bosso</option>
            </select>
          </label>
          <label className="block text-sm">
            Academic level
            <select name="level" required className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Select</option>
              <option value="100">100L</option>
              <option value="200">200L</option>
              <option value="300">300L</option>
              <option value="400">400L</option>
              <option value="500">500L</option>
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Department
          <input name="department" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <label className="block text-sm">
          Location (hostel or lodge)
          <input name="location" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <label className="block text-sm">
          Matric number (optional)
          <input name="matricNumber" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <label className="block text-sm">
          Profile picture (optional, max 5 MB)
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 w-full text-sm" />
        </label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">
          Create account
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        Already registered?{" "}
        <a className="text-[var(--nifes-blue)] hover:underline" href="/login">
          Log in
        </a>
      </p>
    </main>
  );
}
