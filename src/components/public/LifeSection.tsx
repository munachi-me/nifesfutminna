import Link from "next/link";
import { Container } from "./Container";
import { SOCIALS, WEEKLY_RHYTHM } from "@/content/site";
import { SocialLinks } from "./SocialLinks";

export function LifeSection() {
  return (
    <section className="bg-[#c2186f] py-16 text-white sm:py-20">
      <Container className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/70">Fellowship life</p>
          <h2 className="mt-3 font-display text-4xl leading-[1.05] tracking-[-0.03em] sm:text-5xl">
            Faith is learned in company.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-8 text-white/85">
            Students gather for worship, prayer and Bible study. They serve in units, belong to cohort families and
            grow through smaller discipleship settings. The chapter&apos;s weekly rhythm includes Sunday worship and a
            midweek prayer meeting and Bible study; confirm current times with campus leadership.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/fellowship" className="rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#c2186f]">Explore fellowship life</Link>
            <Link href="/gallery" className="rounded-full border border-white/35 px-5 py-2.5 text-sm font-bold text-white">Media and gallery</Link>
          </div>
        </div>
        <div className="grid gap-3">
          {WEEKLY_RHYTHM.map((item, index) => (
            <div key={item.title} className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
              <span className="text-[11px] font-bold tracking-[0.2em] text-white/60">0{index + 1}</span>
              <h3 className="mt-1 font-display text-xl">{item.title}</h3>
              <p className="mt-1 text-sm leading-6 text-white/80">{item.body}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function SocialSection() {
  return (
    <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-14">
      <Container className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
        <div>
          <p className="eyebrow">Official channels</p>
          <h2 className="mt-2 font-display text-3xl text-[#17162e]">Follow the fellowship.</h2>
          <p className="mt-2 max-w-xl text-sm leading-7 text-[#625b6d]">
            Photographs, short videos and event highlights are shared on the chapter&apos;s official platforms. We link to
            them rather than republishing media without permission.
          </p>
        </div>
        <div className="flex flex-col items-start gap-4">
          <SocialLinks tone="dark" />
          <div className="flex flex-wrap gap-4 text-sm font-semibold text-[#625b6d]">
            {SOCIALS.map((social) => (
              <a key={social.key} href={social.href} target="_blank" rel="noreferrer noopener" className="hover:text-[#c2186f]">
                {social.label}
              </a>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function JoinSection() {
  return (
    <section className="py-16 sm:py-24">
      <Container>
        <div className="relative overflow-hidden rounded-[2rem] bg-[#17162e] px-7 py-12 text-white sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-[#c2186f]/30 blur-3xl" />
          <div className="relative max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#ff8fc4]">Join the fellowship</p>
            <h2 className="mt-4 font-display text-4xl leading-[1.03] tracking-[-0.03em] sm:text-5xl">
              Come as you are. Grow in Christ. Serve with us.
            </h2>
            <p className="mt-5 text-base leading-8 text-indigo-100/80">
              General membership activates immediately when you create an account. You can then apply to a unit and
              belong to your cohort family, with approval from the relevant leader.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#17162e] transition hover:bg-[#ff8fc4]">
                Create your account
              </Link>
              <Link href="/services/request" className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">
                Request a service
              </Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
