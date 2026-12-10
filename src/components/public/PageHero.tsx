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
    <section className="relative isolate overflow-hidden bg-[#111016] text-white">
      {back ? <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6">{back}</div> : null}
      {imageSrc ? (
        <Image
          src={imageSrc}
          alt={imageAlt ?? ""}
          fill
          priority
          sizes="100vw"
          className={imageFitClass(imageFit)}
          style={{ objectPosition: imagePosition }}
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_82%_12%,rgba(233,30,140,0.28),transparent_30rem),radial-gradient(circle_at_10%_95%,rgba(59,59,152,0.55),transparent_36rem)]" />
      )}
      <div className={imageSrc ? "absolute inset-0 photo-scrim" : "absolute inset-0 bg-[#111016]/35"} />
      <Container className="relative flex min-h-[54vh] flex-col justify-end py-14 sm:min-h-[62vh] sm:py-20 lg:min-h-[66vh]">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.26em] text-[#ff9bce]">{eyebrow}</p>
        <h1 className="display mt-4 max-w-5xl text-[3rem] sm:text-7xl lg:text-[6.4rem]">{title}</h1>
        {intro ? <p className="mt-6 max-w-2xl text-base leading-7 text-white/78 sm:text-lg sm:leading-8">{intro}</p> : null}
        {meta ? <div className="mt-8">{meta}</div> : null}
      </Container>
    </section>
  );
}
