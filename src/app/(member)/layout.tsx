import { getCurrentActor } from "@/lib/auth/server";
import { hasAnyAssignment } from "@/lib/rbac/authorize";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/(auth)/actions";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const showAdmin = hasAnyAssignment(actor);

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <a href="/dashboard" className="font-semibold">
            NIFES FUTMinna
          </a>
          <nav className="flex flex-wrap items-center gap-3 text-sm">
            <a href="/dashboard" className="hover:underline">Dashboard</a>
            <a href="/dashboard/programs" className="hover:underline">Programs</a>
            <a href="/dashboard/announcements" className="hover:underline">Announcements</a>
            <a href="/units" className="hover:underline">Units</a>
            <a href="/families" className="hover:underline">Families</a>
            <a href="/dcg" className="hover:underline">DCG</a>
            <a href="/attendance" className="hover:underline">Attendance</a>
            <a href="/notifications" className="hover:underline">Notifications</a>
            <a href="/profile" className="hover:underline">Profile</a>
            {showAdmin ? (
              <a href="/admin" className="rounded-md bg-[var(--nifes-blue)] px-3 py-1 text-white">Administration</a>
            ) : null}
            <form action={logoutAction}>
              <button type="submit" className="text-slate-500 hover:underline">Log out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
