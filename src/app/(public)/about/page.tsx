import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PhotoCredit } from "@/components/public/FellowshipMedia";
import { PHOTOS } from "@/content/media";
import { CORE_VALUES, MISSION, SITE, VISION } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About",
  description: "Who NIFES FUTMinna is: a student-led, Christ-centred fellowship at Gidan Kwano and Bosso.",
  path: "/about",
});

export default function About() {
  const hero = PHOTOS.find((photo) => photo.key === "social-freshers-community")!;
  const study = PHOTOS.find((photo) => photo.key === "social-freshers-men")!;

  return (
    <>
      <PageHero
        eyebrow="About NIFES FUTMinna"
        title="A student-led fellowship, rooted in Christ."
        intro="We are part of the Nigeria Fellowship of Evangelical Students, serving students at Gidan Kwano and Bosso."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 42%"
      />

      <section className="py-12 sm:py-16">
        <Container className="grid items-center gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
          <div>
            <p className="eyebrow">Who we are</p>
            <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Faith that meets campus life.</h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-[#4d4852]">
              NIFES FUTMinna is a community of students learning to follow Jesus with their whole lives. We gather for
              worship and teaching, grow in forum families and units, and serve the campus in practical ways.
            </p>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#4d4852]">
              You do not need a church background or a polished story to belong here. Come as you are.
            </p>
          </div>
          <figure className="relative aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-[#111016]">
            <Image src={study.src} alt={study.alt} fill sizes="(min-width: 1024px) 42vw, 100vw" className="h-full w-full object-cover" />
            <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-black/85 to-transparent p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
              <p className="max-w-[14rem] text-sm font-bold leading-5 text-white">{study.caption}</p>
              <PhotoCredit photo={study} light />
            </figcaption>
          </figure>
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#111016] py-12 text-white sm:py-16">
        <Container>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Our identity</p>
          <h2 className="display-tight mt-3 max-w-3xl text-3xl sm:text-4xl">Rooted in Christ. Sent to campus.</h2>
          <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="border-t border-white/15 pt-6">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Our vision</p>
              <p className="mt-2 font-display text-xl font-extrabold leading-7 tracking-[-0.03em] sm:text-2xl sm:leading-9">
                {VISION}
              </p>
            </div>
            <div className="border-t border-white/15 pt-6">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Our mission</p>
              <p className="mt-2 text-sm leading-6 text-white/75 sm:text-base sm:leading-7">{MISSION}</p>
            </div>
          </div>
          <p className="mt-6 max-w-2xl text-[11px] leading-5 text-white/50">
            These are the vision and mission of the Nigeria Fellowship of Evangelical Students, lived out by the
            FUTMinna chapter at Gidan Kwano and Bosso.
          </p>
        </Container>
      </section>

      <section className="border-b border-[#111016]/15 bg-[#ece4d6] py-12 sm:py-16">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">What guides us</p>
              <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Core values.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#5c5661]">
              Ten commitments that shape how we study, serve, lead and live together.
            </p>
          </div>

          <div className="mt-8 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_VALUES.map((value, index) => (
              <div key={value.title} className="border-t border-[#111016]/20 py-4">
                <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#c2186f]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">{value.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-[#4d4852]">{value.summary}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div>
            <p className="eyebrow">Wider family</p>
            <h2 className="display-tight mt-3 text-2xl text-[#111016] sm:text-3xl">Part of NIFES Nigeria.</h2>
          </div>
          <div>
            <p className="max-w-2xl text-sm leading-6 text-[#4d4852]">
              NIFES FUTMinna is a campus chapter of the Nigeria Fellowship of Evangelical Students, a national movement
              of students reaching students for Christ. The vision, mission and core values above belong to the wider
              movement; this chapter expresses them in the particular life of FUT Minna.
            </p>
            <a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="public-link mt-5 inline-flex text-sm">
              Visit the national fellowship ↗
            </a>
          </div>
        </Container>
      </section>

      <section className="pb-12 sm:pb-16">
        <Container className="flex flex-col gap-4 rounded-[1.3rem] bg-[#111016] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Next step</p>
            <h2 className="display-tight mt-2 text-2xl sm:text-3xl">Come and see.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/campuses" className="public-btn public-btn-light">Find your campus</Link>
            <Link href="/register" className="public-btn public-btn-ghost">Join the fellowship</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
