import { getCurrentActor } from "@/lib/auth/server";
import { can } from "@/lib/rbac/authorize";
import { redirect } from "next/navigation";

/** Admin shell: server-side gate. Hiding UI is not authorization; each admin
 * page/action re-checks its own scoped permission on the server. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const hasAnyAdminPermission = actor.assignments.length > 0;
  if (!hasAnyAdminPermission) redirect("/dashboard");
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <span className="font-semibold">NIFES FUTMinna — Administration</span>
          <nav className="flex gap-4 text-sm">
            <a href="/admin/verification" className="hover:underline">Verification</a>
            <a href="/admin/members" className="hover:underline">Members</a>
            <a href="/admin/programs" className="hover:underline">Programs</a>
            <a href="/admin/announcements" className="hover:underline">Announcements</a>
            <a href="/admin/attendance" className="hover:underline">Attendance</a>
            <a href="/admin/services" className="hover:underline">Services</a>
            <a href="/admin/audit" className="hover:underline">Audit</a>
            <a href="/admin/system" className="hover:underline">System</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
