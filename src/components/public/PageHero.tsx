import Image from "next/image";
import type { ReactNode } from "react";
import type { ImageFit } from "@/lib/images/presentation";
import { imageFitClass } from "@/lib/images/presentation";
import { Container } from "./Container";

export function PageHero({
  eyebrow,
  title,
  intro,
  meta,
  imageSrc,
  imageAlt,
  imagePosition = "center",
  imageFit = "cover",
  back,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  meta?: ReactNode;
  imageSrc?: string;
  imageAlt?: string;
  imagePosition?: string;
  imageFit?: ImageFit;
  back?: ReactNode;
}) {
  return (
    <section data-public-page-hero className="relative isolate overflow-hidden bg-[#111016] text-white">
      {back ? <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">{back}</div> : null}
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt={imageAlt ?? ""}
          fill
          priority
          sizes="100vw"
          className={`${imageFitClass(imageFit)} h-full w-full`}
          style={{ objectPosition: imagePosition }}
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_12%,rgba(233,30,140,0.28),transparent_30rem),radial-gradient(circle_at_10%_95%,rgba(59,59,152,0.55),transparent_36rem)]" />
      )}
      <div className={imageSrc ? "absolute inset-0 photo-scrim" : "absolute inset-0 bg-[#111016]/35"} />
      <Container className="relative flex min-h-[22rem] flex-col justify-end py-10 sm:min-h-[26rem] sm:py-14 lg:min-h-[30rem]">
        <p className="public-rise text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#ff9bce]">{eyebrow}</p>
        <h1 className="public-rise public-rise-delay-1 display mt-3 max-w-5xl text-[2.5rem] sm:text-6xl lg:text-[4.6rem]">{title}</h1>
        {intro ? <p className="public-rise public-rise-delay-2 mt-4 max-w-2xl text-sm leading-6 text-white/78 sm:text-base sm:leading-7">{intro}</p> : null}
        {meta ? <div className="public-rise public-rise-delay-3 mt-6">{meta}</div> : null}
      </Container>
    </section>
  );
}
