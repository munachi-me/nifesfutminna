import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PHOTOS } from "@/content/media";

export function HomeJoin() {
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;

  return (
    <section className="relative isolate min-h-[34rem] overflow-hidden bg-[#111016] text-white sm:min-h-[42rem]">
      <Image src={photo.src} alt={photo.alt} fill sizes="100vw" className="object-cover" />
      <div className="absolute inset-0 bg-[#0c0b11]/70" />
      <Container className="relative flex min-h-[34rem] flex-col justify-end py-12 sm:min-h-[42rem] sm:py-16">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Your place</p>
        <h2 className="display mt-4 max-w-[12ch] text-5xl sm:text-7xl lg:text-[6rem]">There&apos;s a place for you here.</h2>
        <p className="mt-5 max-w-lg text-base leading-7 text-white/75">
          Whether you are exploring faith or have walked with Jesus for years, come and belong before you perform.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className="public-btn public-btn-light">Join the fellowship</Link>
          <Link href="/contact" className="public-btn public-btn-ghost">Talk to us</Link>
        </div>
      </Container>
    </section>
  );
}
