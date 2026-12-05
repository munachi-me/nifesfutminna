import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PhotoCredit } from "./FellowshipMedia";
import { HERO_PHOTO } from "@/content/media";

export function HomeHero() {
  return (
    <section className="relative overflow-hidden bg-[#f3efe6]">
      <Container className="grid gap-8 pb-10 pt-8 sm:pt-12 lg:grid-cols-[1.04fr_0.96fr] lg:items-stretch lg:gap-12 lg:pb-14 lg:pt-14">
        <div className="public-rise flex flex-col justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#111016]/20 px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#3d3942]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e91e8c]" />
              NIFES FUTMinna · GK + Bosso
            </p>
            <h1 className="display mt-7 max-w-[13ch] text-[3.45rem] text-[#111016] sm:text-7xl lg:text-[6.2rem]">
              Students reaching students <span className="text-[#c2186f]">for Christ.</span>
            </h1>
          </div>

          <div className="mt-9 max-w-xl">
            <p className="text-base leading-7 text-[#4d4852] sm:text-lg sm:leading-8">
              One fellowship. Two campuses. A generation learning to follow Jesus with their whole lives.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/register" className="public-btn public-btn-dark">
                Join us <span aria-hidden>↗</span>
              </Link>
              <Link href="/fellowship" className="public-btn public-btn-outline">
                Explore our fellowship
              </Link>
            </div>
          </div>
        </div>

        <div className="public-rise public-rise-delay-1 relative min-h-[30rem] overflow-hidden rounded-[1.8rem] bg-[#111016] sm:min-h-[38rem] lg:min-h-[42rem]">
          <Image
            src={HERO_PHOTO.src}
            alt={HERO_PHOTO.alt}
            fill
            priority
            sizes="(min-width: 1024px) 48vw, 100vw"
            className="object-cover object-[center_30%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/5" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#ff9bce]">In worship</p>
              <p className="mt-1 font-display text-lg font-extrabold tracking-[-0.03em] text-white">
                The Lord&apos;s Habitation
              </p>
            </div>
            <PhotoCredit photo={HERO_PHOTO} light />
          </div>
        </div>
      </Container>

      <div className="border-t border-[#111016]/15">
        <Container className="flex items-center justify-between gap-2 py-3 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#5c5661] sm:justify-start sm:gap-x-7 sm:text-[10px] sm:tracking-[0.2em]">
          <span>Worship</span>
          <span aria-hidden className="hidden text-[#c2186f] sm:inline">✦</span>
          <span>Word</span>
          <span aria-hidden className="hidden text-[#c2186f] sm:inline">✦</span>
          <span>Community</span>
          <span aria-hidden className="hidden text-[#c2186f] sm:inline">✦</span>
          <span>Mission</span>
        </Container>
      </div>
    </section>
  );
}
