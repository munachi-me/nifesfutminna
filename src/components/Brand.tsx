import Image from "next/image";
import Link from "next/link";
import { SocialLinks } from "@/components/public/SocialLinks";
import { PublicMobileNav } from "@/components/public/PublicMobileNav";
import { PUBLIC_NAV } from "@/content/public-nav";
import { SITE } from "@/content/site";

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1 ring-black/10"
      style={{ width: size, height: size }}
    >
      <Image src="/nifes-logo.png" alt="NIFES logo" width={size - 4} height={size - 4} priority className="object-contain" />
    </span>
  );
}

const FOOTER_EXPLORE = [
  ["About", "/about"],
  ["Gidan Kwano", "/campuses/gk"],
  ["Bosso", "/campuses/bosso"],
  ["Leadership", "/leadership"],
  ["Fellowship life", "/fellowship"],
  ["Units", "/fellowship/units"],
  ["Forums", "/fellowship/families"],
  ["DCG", "/fellowship/dcg"],
] as const;

const FOOTER_CONNECT = [
  ["Programs", "/programs"],
  ["Announcements", "/announcements"],
  ["Gallery", "/gallery"],
  ["Service requests", "/services"],
  ["Prayer request", "/prayer-request"],
  ["Member portal", "/login"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
] as const;

const MAP_LINKS = [
  ["GK campus", "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Gidan+Kwano"],
  ["Bosso campus", "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Bosso"],
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#111016]/15 bg-[#f3efe6]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="NIFES FUTMinna home">
          <BrandMark size={42} />
          <span className="min-w-0 leading-none">
            <span className="block truncate font-display text-[17px] font-extrabold tracking-[-0.04em] text-[#111016]">
              NIFES FUTMinna
            </span>
            <span className="mt-1 block truncate text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#6c6570]">
              Gidan Kwano · Bosso
            </span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden shrink-0 items-center gap-5 lg:flex xl:gap-7">
          {PUBLIC_NAV.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#3d3942] transition hover:text-[#c2186f] xl:text-[10px] xl:tracking-[0.18em]"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/login"
            className="hidden text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#3d3942] transition hover:text-[#c2186f] lg:inline-flex xl:text-[10px] xl:tracking-[0.18em]"
          >
            Login
          </Link>
          <div className="hidden shrink-0 sm:block">
            <Link href="/register" className="public-btn public-btn-dark whitespace-nowrap px-4 py-2.5 text-xs xl:px-5">
              Join the fellowship
            </Link>
          </div>
          <PublicMobileNav />
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="bg-[#0c0b11] text-[#e8e3d8]">
      <div className="mx-auto max-w-7xl px-5 pb-8 pt-14 sm:px-6 sm:pt-20 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_0.65fr_0.65fr_0.9fr]">
          <div>
            <div className="flex items-center gap-3">
              <BrandMark size={46} />
              <div>
                <p className="font-display text-xl font-extrabold tracking-[-0.04em] text-white">NIFES FUTMinna</p>
                <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#8f8998]">One fellowship · two campuses</p>
              </div>
            </div>
            <p className="mt-6 max-w-sm text-sm leading-7 text-[#a7a1ad]">
              A student-led, Christ-centred campus fellowship at the Federal University of Technology, Minna.
            </p>
            <div className="mt-6">
              <SocialLinks tone="light" />
            </div>
          </div>

          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#7f7989]">Explore</p>
            <div className="mt-5 grid gap-3 text-sm">
              {FOOTER_EXPLORE.map(([label, href]) => (
                <Link key={href} href={href} className="transition hover:text-white">{label}</Link>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#7f7989]">Connect</p>
            <div className="mt-5 grid gap-3 text-sm">
              {FOOTER_CONNECT.map(([label, href]) => (
                <Link key={href} href={href} className="transition hover:text-white">{label}</Link>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#7f7989]">Find us</p>
            <div className="mt-5 grid gap-4 text-sm">
              {MAP_LINKS.map(([label, href]) => (
                <a key={href} href={href} target="_blank" rel="noreferrer noopener" className="group flex items-start justify-between gap-4 border-b border-white/10 pb-3 transition hover:text-white">
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span className="mt-1 block text-xs text-[#8f8998]">Chapel of Grace, FUT Minna</span>
                  </span>
                  <span className="text-[#ff9bce] transition group-hover:translate-x-0.5">↗</span>
                </a>
              ))}
              <a href={`mailto:${SITE.email}`} className="text-xs text-[#8f8998] transition hover:text-white">
                {SITE.email}
              </a>
              <a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="text-xs text-[#8f8998] transition hover:text-white">
                National NIFES · nifes.org.ng ↗
              </a>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-[11px] text-[#777180] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NIFES FUTMinna. All rights reserved.</p>
          <p>Students reaching students for Christ.</p>
        </div>
      </div>
    </footer>
  );
}
