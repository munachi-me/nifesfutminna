import { PublicHeader, PublicFooter } from "@/components/Brand";

export default function Privacy() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold">Privacy</h1>
        <div className="mt-4 space-y-3 text-slate-600">
          <p>Your phone number and email address are never shown to other ordinary members. Attendance records are private to you and authorized officers.</p>
          <p>Administrators may view contact details only within their own campus or group scope and for legitimate operational purposes.</p>
          <p>Final retention periods and privacy notices require leadership/legal confirmation before launch.</p>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
