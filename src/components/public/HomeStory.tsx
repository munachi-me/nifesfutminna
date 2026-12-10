import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PhotoCard, PhotoCredit } from "./FellowshipMedia";
import { PHOTOS } from "@/content/media";

const byKey = (key: string) => PHOTOS.find((photo) => photo.key === key)!;

export function HomeStory() {
  const community = byKey("social-freshers-worship");
  const small = ["social-freshers-choir", "social-prayer", "social-word", "social-freshers-men"].map(byKey);

  return (
    <section className="bg-[#111016] py-16 text-white sm:py-24 lg:py-28">
      <Container>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Fellowship life</p>
            <h2 className="display-tight mt-4 max-w-2xl text-4xl sm:text-5xl lg:text-[4rem]">This is the fellowship.</h2>
          </div>
          <Link href="/gallery" className="text-sm font-bold text-[#ff9bce] transition hover:text-white">
            See the gallery →
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative min-h-[28rem] overflow-hidden rounded-[1.4rem] sm:col-span-2 sm:row-span-2 lg:min-h-full">
            <Image
              src={community.src}
              alt={community.alt}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
              <p className="max-w-md font-display text-2xl font-extrabold leading-tight tracking-[-0.04em] sm:text-3xl">
                {community.caption}
              </p>
              <div className="mt-5 flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ff9bce]">NIFES FUTMinna · 2026</p>
                <PhotoCredit photo={community} light />
              </div>
            </div>
          </div>

          {small.map((photo) => (
            <PhotoCard key={photo.key} photo={photo} />
          ))}
        </div>
      </Container>
    </section>
  );
}
