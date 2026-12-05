export default function Contact() {
  return (
    <div className="max-w-3xl space-y-3">
      <h1 className="text-2xl font-bold">Contact</h1>
      <p className="text-sm text-slate-600">
        For general enquiries, reach the campus executive council through the fellowship&apos;s official channels.
        External organizations can request unit services through the service request form.
      </p>
      <p className="text-sm text-slate-600">
        Member contact details are not published publicly. Signed-in members can see appropriate profile information
        such as name, campus, department, academic level, family and unit memberships.
      </p>
      <a className="inline-block text-sm text-[var(--nifes-blue)] hover:underline" href="/services/request">Request a service →</a>
    </div>
  );
}
