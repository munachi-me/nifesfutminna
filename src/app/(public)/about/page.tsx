import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PhotoCredit } from "@/components/public/FellowshipMedia";
import { PHOTOS } from "@/content/media";
import { SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About",
  description: "Who NIFES FUTMinna is: a student-led, Christ-centred fellowship at Gidan Kwano and Bosso.",
  path: "/about",
});

const PILLARS = [
  ["Word", "Scripture shapes the way we think, pray and live. Teaching is practical, Christ-centred and open to questions."],
  ["Community", "Cohort families, units and small groups make faith personal. No one should have to walk alone."],
  ["Mission", "Students are sent into their fields, churches and cities as witnesses to Jesus."],
] as const;

export default function About() {
  const hero = PHOTOS.find((photo) => photo.key === "word")!;
  const study = PHOTOS.find((photo) => photo.key === "bible-study")!;

  return (
    <>
      <PageHero
        eyebrow="About NIFES FUTMinna"
        title="A student-led fellowship, rooted in Christ."
        intro="We are part of the Nigeria Fellowship of Evangelical Students, serving students at Gidan Kwano and Bosso."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 30%"
      />

      <section className="py-16 sm:py-24">
        <Container className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <p className="eyebrow">Who we are</p>
            <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl">
              Faith that meets campus life.
            </h2>
            <p className="mt-6 max-w-xl text-base leading-7 text-[#4d4852]">
              NIFES FUTMinna is a community of students learning to follow Jesus with their whole lives. We gather for
              worship and teaching, grow in cohort families and units, and serve the campus in practical ways.
            </p>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#4d4852]">
              You do not need a church background or a polished story to belong here. Come as you are.
            </p>
          </div>
          <figure className="relative aspect-[4/5] overflow-hidden rounded-[1.6rem] bg-[#111016]">
            <Image src={study.src} alt={study.alt} fill sizes="(min-width: 1024px) 42vw, 100vw" className="object-cover" />
            <figcaption className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-gradient-to-t from-black/80 to-transparent p-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
              <p className="max-w-[14rem] text-sm font-bold leading-5 text-white">{study.caption}</p>
              <PhotoCredit photo={study} light />
            </figcaption>
          </figure>
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#ece4d6] py-16 sm:py-24">
        <Container>
          <p className="eyebrow">What shapes us</p>
          <h2 className="display-tight mt-4 max-w-3xl text-4xl text-[#111016] sm:text-5xl">Word. Community. Mission.</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-3">
            {PILLARS.map(([title, body], index) => (
              <div key={title} className="border-t border-[#111016]/20 pt-5">
                <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#c2186f]">0{index + 1}</span>
                <h3 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#111016]">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-[#4d4852]">{body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-24">
        <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow">Wider family</p>
            <h2 className="display-tight mt-4 text-3xl text-[#111016] sm:text-4xl">Part of NIFES Nigeria.</h2>
          </div>
          <div>
            <p className="max-w-2xl text-base leading-7 text-[#4d4852]">
              NIFES FUTMinna is a campus chapter of the Nigeria Fellowship of Evangelical Students, a national movement
              of students reaching students for Christ.
            </p>
            <a
              href={SITE.national.url}
              target="_blank"
              rel="noreferrer noopener"
              className="public-link mt-5 inline-flex text-sm"
            >
              Visit the national fellowship ↗
            </a>
          </div>
        </Container>
      </section>

      <section className="pb-16 sm:pb-24">
        <Container className="flex flex-col gap-5 rounded-[1.5rem] bg-[#111016] p-7 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Next step</p>
            <h2 className="display-tight mt-2 text-3xl sm:text-4xl">Come and see.</h2>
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
