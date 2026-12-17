import Image from "next/image";
import Link from "next/link";
import { Container } from "./Container";
import { PHOTOS } from "@/content/media";
import { PublicReveal } from "./PublicReveal";

export function HomePrayer() {
  const photo = PHOTOS.find((item) => item.key === "social-prayer")!;

  return (
    <section className="py-10 sm:py-14">
      <Container>
        <PublicReveal>
        <div className="grid overflow-hidden rounded-[1.5rem] border border-[#111016]/15 bg-[#faf7f0] transition duration-300 hover:shadow-[0_24px_55px_-38px_rgba(17,16,22,0.4)] lg:grid-cols-[0.9fr_1.1fr]">
        <div className="relative min-h-[14rem] lg:min-h-full">
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 42vw, 100vw" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent lg:bg-gradient-to-r" />
        </div>
        <div className="flex flex-col justify-center p-5 sm:p-8">
          <p className="eyebrow">Prayer</p>
          <h2 className="display-tight mt-2 max-w-lg text-2xl text-[#111016] sm:text-3xl">Whatever you are carrying, you do not have to carry it alone.</h2>
          <p className="mt-3 max-w-xl text-xs leading-6 text-[#5c5661]">
            Send a private prayer request to the campus prayer team. No account is required, and your request is never published.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/prayer-request" className="public-btn public-btn-dark">Share a prayer request</Link>
            <Link href="/contact" className="public-btn public-btn-outline">Talk to us</Link>
          </div>
        </div>
        </div>
        </PublicReveal>
      </Container>
    </section>
  );
}
