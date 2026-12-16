import Link from "next/link";
import { Card, Notice } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { attendanceErrorMessage } from "@/modules/attendance/attendance.rules";
import { checkInAction } from "../../actions";

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; checkedin?: string; error?: string }>;
}) {
  const { token, checkedin, error } = await searchParams;
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-xl font-bold">Event check-in</h1>
      {checkedin === "1" ? (
        <Card title="Check-in complete">
          <Notice tone="success">Check-in complete. Your attendance has been recorded.</Notice>
          <Link href="/attendance" className="btn-secondary mt-4 inline-flex">
            Back to attendance
          </Link>
        </Card>
      ) : (
        <Card title="Confirm your attendance">
          <p className="text-sm text-slate-600">
            This check-in is tied to one event. Duplicate check-ins are rejected and every attempt is logged.
          </p>
          {error ? (
            <div className="mt-3">
              <Notice tone="error">{attendanceErrorMessage(error)}</Notice>
            </div>
          ) : null}
          <form action={checkInAction} className="mt-4 space-y-3">
            <label className="block text-sm">
              Event token
              <input name="token" defaultValue={token ?? ""} required className="mt-1 w-full rounded-md border border-slate-300 p-2 font-mono text-xs" />
            </label>
            <PendingButton label="Check in" pendingLabel="Checking in…" className="px-4 py-2 text-sm" />
          </form>
        </Card>
      )}
    </div>
  );
}
