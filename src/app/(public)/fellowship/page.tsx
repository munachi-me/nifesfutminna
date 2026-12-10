import { richTextToPlainText } from "@/lib/content/rich-text";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { HomeRhythm } from "@/components/public/HomeRhythm";
import { PHOTOS } from "@/content/media";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Fellowship",
  description: "Weekly worship, Bible study, forums, units and Discipleship Cell Groups at NIFES FUTMinna.",
  path: "/fellowship",
});

const EXPRESSIONS = [
  {
    title: "Forums",
    href: "/fellowship/families",
    photoKey: "social-freshers-community",
    label: "Forum care",
    body: "Every student belongs to a forum with their academic level.",
  },
  {
    title: "Units",
    href: "/fellowship/units",
    photoKey: "social-freshers-choir",
    label: "Serving together",
    body: "Nine teams, from Prayer to Technical, where gifts become service.",
  },
  {
    title: "DCG",
    href: "/fellowship/dcg",
    photoKey: "social-freshers-men",
    label: "GK campus",
    body: "Discipleship Cell Groups for closer study, prayer and accountability.",
  },
] as const;

export default function Fellowship() {
  const hero = PHOTOS.find((photo) => photo.key === "social-freshers-worship")!;

  return (
    <>
      <PageHero
        eyebrow="Fellowship life"
        title="A fellowship, not a crowd."
        intro="Worship, teaching, small groups and service. There are many ways in, but one centre: Jesus."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 30%"
      />

      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr] lg:gap-12">
            <div>
              <p className="eyebrow">What to expect</p>
              <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Come, and bring your questions.</h2>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              {[
                ["Worship", "We sing, pray and make room for God."],
                ["Teaching", "Scripture opened plainly and applied to campus life."],
                ["People", "A seat, a conversation and a community to belong to."],
              ].map(([title, body], index) => (
                <div key={title} className="border-t border-[#111016]/20 pt-4">
                  <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#c2186f]">0{index + 1}</span>
                  <h3 className="mt-2 font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{title}</h3>
                  <p className="mt-1.5 text-xs leading-5 text-[#5c5661]">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <HomeRhythm />

      <section className="py-12 sm:py-16">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Find your place</p>
              <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Three ways to belong.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#5c5661]">Start with a Sunday, then go deeper through a forum, unit or DCG.</p>
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {EXPRESSIONS.map((item) => {
              const photo = PHOTOS.find((entry) => entry.key === item.photoKey)!;
              return (
                <Link key={item.href} href={item.href} className="group overflow-hidden rounded-[1.5rem] border border-[#111016]/15 bg-[#faf7f0]">
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#111016]">
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      sizes="(min-width: 1024px) 33vw, 100vw"
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
                    />
                    <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.16em] text-[#111016]">
                      {item.label}
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-xl font-extrabold tracking-[-0.04em] text-[#111016]">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-[#5c5661]">{richTextToPlainText(item.body, 260)}</p>
                    <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#c2186f]">
                      Explore <span aria-hidden className="inline-block transition group-hover:translate-x-1">→</span>
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="pb-12 sm:pb-16">
        <Container className="flex flex-col gap-4 rounded-[1.3rem] bg-[#e91e8c] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/75">First time?</p>
            <h2 className="display-tight mt-2 text-2xl sm:text-3xl">You will not be a stranger.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/contact" className="public-btn public-btn-light">Plan a visit</Link>
            <Link href="/register" className="public-btn public-btn-ghost">Join the fellowship</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
