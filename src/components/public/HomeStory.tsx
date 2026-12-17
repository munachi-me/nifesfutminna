import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PhotoCard, PhotoCredit } from "./FellowshipMedia";
import { PHOTOS } from "@/content/media";
import { PublicReveal } from "./PublicReveal";

const byKey = (key: string) => PHOTOS.find((photo) => photo.key === key)!;

export function HomeStory() {
  const community = byKey("social-freshers-worship");
  const small = ["social-freshers-choir", "social-prayer", "social-word", "social-freshers-men"].map(byKey);

  return (
    <section className="bg-[#111016] py-12 text-white sm:py-16 lg:py-20">
      <Container>
        <PublicReveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Fellowship life</p>
              <h2 className="display-tight mt-3 max-w-2xl text-3xl sm:text-4xl lg:text-[3.2rem]">This is the fellowship.</h2>
            </div>
            <Link href="/gallery" className="text-sm font-bold text-[#ff9bce] transition hover:text-white">
              See the gallery →
            </Link>
          </div>
        </PublicReveal>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <PublicReveal className="col-span-2 sm:row-span-2" delay={40}>
          <div className="relative h-full min-h-[22rem] overflow-hidden rounded-[1.2rem] sm:min-h-[28rem]">
            <Image
              src={community.src}
              alt={community.alt}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
              <p className="max-w-md font-display text-xl font-extrabold leading-tight tracking-[-0.04em] sm:text-2xl">
                {community.caption}
              </p>
              <div className="mt-3 flex flex-col gap-1.5 xl:flex-row xl:items-center xl:justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ff9bce]">NIFES FUTMinna · 2026</p>
                <PhotoCredit photo={community} light />
              </div>
            </div>
          </div>
          </PublicReveal>

          {small.map((photo, index) => (
            <PublicReveal key={photo.key} delay={90 + index * 60} className="h-full">
              <PhotoCard photo={photo} />
            </PublicReveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
