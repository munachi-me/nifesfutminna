import { getCurrentActor } from "@/lib/auth/server";
import { hasAnyAssignment } from "@/lib/rbac/authorize";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (!hasAnyAssignment(actor)) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/admin" className="font-semibold">NIFES Administration</Link>
          <nav className="flex flex-wrap items-center gap-3 text-sm">
            <Link href="/admin" className="hover:underline">Overview</Link>
            <Link href="/admin/campus/gk" className="hover:underline">GK</Link>
            <Link href="/admin/campus/bosso" className="hover:underline">Bosso</Link>
            <Link href="/admin/leadership" className="hover:underline">Council</Link>
            <Link href="/admin/members" className="hover:underline">Members</Link>
            <Link href="/admin/programs" className="hover:underline">Programs</Link>
            <Link href="/admin/announcements" className="hover:underline">Announcements</Link>
            <Link href="/admin/attendance" className="hover:underline">Attendance</Link>
            <Link href="/admin/services" className="hover:underline">Service requests</Link>
            <Link href="/admin/dcg" className="hover:underline">DCG</Link>
            <Link href="/admin/audit" className="hover:underline">Audit</Link>
            <Link href="/admin/system" className="hover:underline">System</Link>
            <Link href="/dashboard" className="text-slate-500 hover:underline">Member area</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}
