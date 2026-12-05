import Image from "next/image";
import Link from "next/link";
import { SocialLinks } from "@/components/public/SocialLinks";
import { SITE } from "@/content/site";

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-black/10"
      style={{ width: size, height: size }}
    >
      <Image src="/nifes-logo.png" alt="NIFES logo" width={size - 6} height={size - 6} priority />
    </span>
  );
}

const NAV = [
  ["About", "/about"],
  ["Beliefs", "/about/beliefs"],
  ["Programs", "/programs"],
  ["Campuses", "/campuses"],
  ["Fellowship", "/fellowship"],
  ["Gallery", "/gallery"],
  ["Contact", "/contact"],
] as const;

const FOOTER_LINKS = [
  ["About NIFES FUTMinna", "/about"],
  ["Vision & Mission", "/about/vision-mission"],
  ["Core Values", "/about/core-values"],
  ["Doctrinal Statement", "/about/beliefs"],
  ["Our Philosophy", "/about/philosophy"],
  ["History", "/about/history"],
] as const;

const FELLOWSHIP_LINKS = [
  ["Programs", "/programs"],
  ["Gidan Kwano campus", "/campuses/gk"],
  ["Bosso campus", "/campuses/bosso"],
  ["Units", "/fellowship/units"],
  ["Families", "/fellowship/families"],
  ["DCG", "/fellowship/dcg"],
  ["Gallery", "/gallery"],
  ["Announcements", "/announcements"],
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#e2d8c8] bg-[#fbf7ef]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="NIFES FUTMinna home">
          <BrandMark size={42} />
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-lg font-semibold tracking-[-0.02em] text-[#17162e]">
              NIFES FUTMinna
            </span>
            <span className="block truncate text-[10px] font-bold uppercase tracking-[0.2em] text-[#8a8175]">
              Gidan Kwano · Bosso
            </span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
          {NAV.map(([label, href]) => (
            <Link key={href} href={href} className="text-sm font-semibold text-[#514b5e] transition hover:text-[#c2186f]">
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/register"
            className="hidden rounded-full bg-[#17162e] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#c2186f] sm:inline-flex"
          >
            Join the fellowship
          </Link>
          <details className="relative lg:hidden">
            <summary
              className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-full border border-[#d9cfbf] bg-white text-[#17162e] [&::-webkit-details-marker]:hidden"
              aria-label="Open navigation menu"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </summary>
            <div className="absolute right-0 top-full z-50 mt-3 w-72 rounded-2xl border border-[#e2d8c8] bg-[#fbf7ef] p-3 shadow-[0_24px_70px_-30px_rgba(23,22,46,0.55)]">
              <nav aria-label="Mobile navigation" className="grid">
                {NAV.map(([label, href]) => (
                  <Link
                    key={href}
                    href={href}
                    className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#514b5e] transition hover:bg-white hover:text-[#17162e]"
                  >
                    {label}
                  </Link>
                ))}
                <Link href="/announcements" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#514b5e] transition hover:bg-white hover:text-[#17162e]">
                  Announcements
                </Link>
                <Link href="/services/request" className="rounded-xl px-3 py-2.5 text-sm font-semibold text-[#514b5e] transition hover:bg-white hover:text-[#17162e]">
                  Request a service
                </Link>
                <Link href="/register" className="mt-2 rounded-xl bg-[#17162e] px-3 py-3 text-center text-sm font-bold text-white">
                  Join the fellowship
                </Link>
              </nav>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="bg-[#12111f] text-[#c8c4d8]">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr_1fr_1.15fr]">
          <div>
            <div className="flex items-center gap-3">
              <BrandMark size={44} />
              <div>
                <p className="font-display text-xl font-semibold text-white">NIFES FUTMinna</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8d87a1]">One fellowship · two campuses</p>
              </div>
            </div>
            <p className="mt-5 max-w-sm text-sm leading-7 text-[#a9a4ba]">
              The campus fellowship of the Nigeria Fellowship of Evangelical Students at the Federal University of
              Technology, Minna. Reaching and discipling students at Gidan Kwano and Bosso.
            </p>
            <div className="mt-6">
              <SocialLinks tone="light" />
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8d87a1]">About</p>
            <div className="mt-5 grid gap-3 text-sm">
              {FOOTER_LINKS.map(([label, href]) => (
                <Link key={href} href={href} className="transition hover:text-white">{label}</Link>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8d87a1]">Fellowship</p>
            <div className="mt-5 grid gap-3 text-sm">
              {FELLOWSHIP_LINKS.map(([label, href]) => (
                <Link key={href} href={href} className="transition hover:text-white">{label}</Link>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8d87a1]">Connect</p>
            <div className="mt-5 grid gap-3 text-sm">
              <a href={`mailto:${SITE.national.email}`} className="transition hover:text-white">{SITE.national.email}</a>
              <a href={`tel:${SITE.national.phone.replace(/\s/g, "")}`} className="transition hover:text-white">{SITE.national.phone}</a>
              <a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="transition hover:text-white">
                National NIFES website ↗
              </a>
              <Link href="/services/request" className="transition hover:text-white">Request a unit service</Link>
              <Link href="/login" className="transition hover:text-white">Member portal</Link>
              <Link href="/privacy" className="transition hover:text-white">Privacy</Link>
              <Link href="/terms" className="transition hover:text-white">Terms</Link>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-[#7f7994] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} NIFES FUTMinna. All rights reserved.</p>
          <p>
            National office: Jos, Plateau State ·{" "}
            <a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="underline decoration-white/20 underline-offset-4 hover:text-white">
              nifes.org.ng
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
