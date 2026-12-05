import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/Brand";
import { getCurrentActor } from "@/lib/auth/server";
import { hasAnyAssignment } from "@/lib/rbac/authorize";

const NAV = [
  ["Overview", "/admin"],
  ["GK", "/admin/campus/gk"],
  ["Bosso", "/admin/campus/bosso"],
  ["Council", "/admin/leadership"],
  ["Members", "/admin/members"],
  ["Programs", "/admin/programs"],
  ["Announcements", "/admin/announcements"],
  ["Attendance", "/admin/attendance"],
  ["Services", "/admin/services"],
  ["DCG", "/admin/dcg"],
  ["Audit", "/admin/audit"],
  ["System", "/admin/system"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (!hasAnyAssignment(actor)) redirect("/dashboard");

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/admin" className="flex items-center gap-3">
            <BrandMark size={38} />
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900">NIFES Administration</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">Scoped campus access</span>
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
            {NAV.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className="rounded-lg px-2.5 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {label}
              </Link>
            ))}
            <Link href="/dashboard" className="rounded-lg px-2.5 py-1.5 font-medium text-brand transition hover:bg-brand-soft">
              Member area
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
