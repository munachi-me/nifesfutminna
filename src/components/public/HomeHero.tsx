import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PhotoCredit } from "./FellowshipMedia";
import { HERO_PHOTO } from "@/content/media";

export function HomeHero() {
  return (
    <section className="relative overflow-hidden bg-[#f3efe6]">
      <Container className="grid gap-7 pb-8 pt-6 sm:pt-10 lg:grid-cols-[1.04fr_0.96fr] lg:items-stretch lg:gap-10 lg:pb-10 lg:pt-10">
        <div className="public-rise flex flex-col justify-between">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#111016]/20 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#3d3942]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#e91e8c]" />
              NIFES FUTMinna · GK + Bosso
            </p>
            <h1 className="display mt-5 max-w-[13ch] text-[2.9rem] text-[#111016] sm:text-6xl lg:text-[5.2rem]">
              Students reaching students <span className="text-[#c2186f]">for Christ.</span>
            </h1>
          </div>

          <div className="mt-7 max-w-lg">
            <p className="text-sm leading-6 text-[#4d4852] sm:text-base sm:leading-7">
              One fellowship. Two campuses. A generation learning to follow Jesus with their whole lives.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/register" className="public-btn public-btn-dark">
                Join us <span aria-hidden>↗</span>
              </Link>
              <Link href="/fellowship" className="public-btn public-btn-outline">
                Explore our fellowship
              </Link>
            </div>
          </div>
        </div>

        <div className="public-rise public-rise-delay-1 relative min-h-[24rem] overflow-hidden rounded-[1.5rem] bg-[#111016] sm:min-h-[30rem] lg:min-h-[34rem]">
          <Image
            src={HERO_PHOTO.src}
            alt={HERO_PHOTO.alt}
            fill
            priority
            sizes="(min-width: 1024px) 48vw, 100vw"
            className="h-full w-full object-cover object-[center_30%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/5" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#ff9bce]">In worship</p>
              <p className="mt-1 font-display text-base font-extrabold tracking-[-0.03em] text-white">
                Worship gathering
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
