import { getCurrentActor } from "@/lib/auth/server";
import { redirect } from "next/navigation";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <a href="/dashboard" className="font-semibold">NIFES FUTMinna</a>
          <nav className="flex gap-4 text-sm">
            <a href="/programs" className="hover:underline">Programs</a>
            <a href="/announcements" className="hover:underline">Announcements</a>
            <a href="/units" className="hover:underline">Units</a>
            <a href="/families" className="hover:underline">Families</a>
            <a href="/dcg" className="hover:underline">DCG</a>
            <a href="/attendance" className="hover:underline">Attendance</a>
            <a href="/notifications" className="hover:underline">Notifications</a>
            <a href="/profile" className="hover:underline">Profile</a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
