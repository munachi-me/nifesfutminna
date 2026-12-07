import { Card } from "@/components/ui";
import { checkInAction } from "../../actions";
import { PendingButton } from "@/components/PendingButton";

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <div className="mx-auto max-w-lg space-y-4">
      <h1 className="text-xl font-bold">Event check-in</h1>
      <Card title="Confirm your attendance">
        <p className="text-sm text-slate-600">
          This check-in is tied to one event. Duplicate check-ins are rejected and every attempt is logged.
        </p>
        <form action={checkInAction} className="mt-4 space-y-3">
          <label className="block text-sm">
            Event token
            <input name="token" defaultValue={token ?? ""} required className="mt-1 w-full rounded-md border border-slate-300 p-2 font-mono text-xs" />
          </label>
          <PendingButton label="Check in" pendingLabel="Checking in…" className="px-4 py-2 text-sm" />
        </form>
      </Card>
    </div>
  );
}
