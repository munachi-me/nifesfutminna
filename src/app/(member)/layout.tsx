import Link from "next/link";
import { redirect } from "next/navigation";
import { logoutAction } from "@/app/(auth)/actions";
import { BrandMark } from "@/components/Brand";
import { getCurrentActor } from "@/lib/auth/server";
import { hasAnyAssignment } from "@/lib/rbac/authorize";

const NAV = [
  ["Dashboard", "/dashboard"],
  ["Programs", "/dashboard/programs"],
  ["Announcements", "/dashboard/announcements"],
  ["Units", "/units"],
  ["Families", "/families"],
  ["DCG", "/dcg"],
  ["Attendance", "/attendance"],
  ["Notifications", "/notifications"],
  ["Profile", "/profile"],
] as const;

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const showAdmin = hasAnyAssignment(actor);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-3">
            <BrandMark size={38} />
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900">NIFES FUTMinna</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">Member area</span>
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {NAV.map(([label, href]) => (
              <Link key={href} href={href} className="font-medium text-slate-600 transition hover:text-brand">
                {label}
              </Link>
            ))}
            {showAdmin ? (
              <Link href="/admin" className="rounded-xl bg-brand px-3 py-1.5 font-semibold text-white transition hover:bg-brand-dark">
                Administration
              </Link>
            ) : null}
            <form action={logoutAction}>
              <button type="submit" className="font-medium text-slate-500 transition hover:text-red-600">Log out</button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
