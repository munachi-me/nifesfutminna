import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PHOTOS } from "@/content/media";
import { PublicReveal } from "./PublicReveal";

export function HomeJoin() {
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;

  return (
    <section className="relative isolate min-h-[26rem] overflow-hidden bg-[#111016] text-white sm:min-h-[32rem]">
      <Image src={photo.src} alt={photo.alt} fill sizes="100vw" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-[#0c0b11]/70" />
      <Container className="relative flex min-h-[26rem] flex-col justify-end py-10 sm:min-h-[32rem] sm:py-14">
        <PublicReveal>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Your place</p>
        <h2 className="display mt-3 max-w-[12ch] text-4xl sm:text-6xl lg:text-[5rem]">There&apos;s a place for you here.</h2>
        <p className="mt-4 max-w-lg text-sm leading-6 text-white/75">
          Whether you are exploring faith or have walked with Jesus for years, come and belong before you perform.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/register" className="public-btn public-btn-light">Join the fellowship</Link>
          <Link href="/contact" className="public-btn public-btn-ghost">Talk to us</Link>
        </div>
        </PublicReveal>
      </Container>
    </section>
  );
}
