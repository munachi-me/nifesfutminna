/** Registration per spec 6.2: no matric number, no email verification required. */
export default function Register() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <h1 className="text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">After registration, campus leadership verifies your student status.</p>
      <form className="mt-6 space-y-3" action="/api/auth/sign-up/email" method="post">
        <label className="block text-sm">Full name<input name="name" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm">Email<input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm">Password (min 10 characters)<input name="password" type="password" required minLength={10} autoComplete="new-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">Phone<input name="phone" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
          <label className="block text-sm">Gender
            <select name="gender" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </label>
          <label className="block text-sm">Campus
            <select name="campus" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="GK">Gidan Kwano (GK)</option>
              <option value="BOSSO">Bosso</option>
            </select>
          </label>
          <label className="block text-sm">Academic level
            <select name="level" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option>100</option><option>200</option><option>300</option><option>400</option><option>500</option>
            </select>
          </label>
        </div>
        <label className="block text-sm">Department<input name="department" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm">Location (hostel/lodge)<input name="location" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">Create account</button>
      </form>
      <p className="mt-4 text-sm text-slate-600">Already registered? <a className="text-[var(--nifes-blue)] hover:underline" href="/login">Log in</a></p>
    </main>
  );
}
