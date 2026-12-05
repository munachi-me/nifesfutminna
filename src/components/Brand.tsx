import Image from "next/image";
import Link from "next/link";

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-200"
      style={{ width: size, height: size }}
    >
      <Image src="/nifes-logo.png" alt="NIFES logo" width={size - 6} height={size - 6} priority />
    </span>
  );
}

const NAV = [
  ["About", "/about"],
  ["Campuses", "/campuses"],
  ["Programs", "/programs"],
  ["Announcements", "/announcements"],
  ["Services", "/services"],
  ["Contact", "/contact"],
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <BrandMark size={40} />
          <span className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-slate-900">NIFES FUTMinna</span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500">
              Gidan Kwano · Bosso
            </span>
          </span>
        </Link>

        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          {NAV.map(([label, href]) => (
            <Link key={href} href={href} className="font-medium text-slate-600 transition hover:text-brand">
              {label}
            </Link>
          ))}
          <Link
            href="/login"
            className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark"
          >
            Member login
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-20 border-t border-white/10 bg-[#23235f] text-slate-300">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <BrandMark size={40} />
            <div>
              <p className="font-semibold text-white">NIFES FUTMinna</p>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-400">One fellowship · two campuses</p>
            </div>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">
            Nigeria Fellowship of Evangelical Students, Federal University of Technology, Minna.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Explore</p>
          <div className="mt-4 grid gap-2 text-sm">
            {NAV.slice(0, 4).map(([label, href]) => (
              <Link key={href} href={href} className="transition hover:text-white">
                {label}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Members</p>
          <div className="mt-4 grid gap-2 text-sm">
            <Link href="/login" className="transition hover:text-white">Member portal</Link>
            <Link href="/register" className="transition hover:text-white">Create account</Link>
            <Link href="/privacy" className="transition hover:text-white">Privacy</Link>
            <Link href="/terms" className="transition hover:text-white">Terms</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:px-6">
          <p>© {new Date().getFullYear()} NIFES FUTMinna. All rights reserved.</p>
          <p>Built for the fellowship at Gidan Kwano and Bosso.</p>
        </div>
      </div>
    </footer>
  );
}
