import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { Section } from "@/components/public/Section";
import { ImageFeatureCard } from "@/components/public/ImageFeatureCard";
import { PublicCTA } from "@/components/public/PublicCTA";
import { PHOTOS, UNIT_PHOTOS } from "@/content/media";
import { UNITS } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Units",
  description: "The nine serving teams of NIFES FUTMinna and how each one contributes to fellowship life.",
  path: "/fellowship/units",
});

const UNIT_DISPLAY_NAMES: Record<string, string> = {
  "Choir (The Lord's Habitation)": "Choir / The Lord's Habitation (TLH)",
  "Press/Media": "Press / Media",
};

function unitPhoto(name: string) {
  return UNIT_PHOTOS[name === "Press/Media" ? "Press" : name];
}

export default function UnitsPage() {
  const hero = PHOTOS.find((photo) => photo.key === "social-freshers-choir")!;

  return (
    <>
      <PageHero
        back={<PublicBackLink fallback="/fellowship" label="Fellowship" tone="overlay" />}
        eyebrow="Serving together"
        title="Serving is part of belonging."
        intro="Nine teams carry the practical life of the fellowship — from prayer and Scripture to welcome, sound, worship, media, outreach, drama and academic encouragement. Find the place where your gift can serve others."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 32%"
      />

      <Section className="py-12 sm:py-16" eyebrow="Why we serve" title="Faith becomes practical when we serve.">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          <p className="max-w-lg font-display text-2xl font-extrabold leading-tight tracking-[-0.04em] text-[#111016] sm:text-3xl">
            The fellowship is carried by people who show up, use what they have and serve one another with joy.
          </p>
          <div>
            <p className="max-w-2xl text-sm leading-6 text-[#4d4852]">
              Units are the serving teams of NIFES FUTMinna. They make worship possible, help students meet Christ,
              welcome people well, tell the fellowship&apos;s story and encourage excellence in study and vocation.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d4852]">
              Each campus has its own teams, and members may serve in more than one. You do not need to arrive with a
              finished skill — willingness, teachability and a heart for people matter more.
            </p>
            <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-[#111016]/15 pt-5">
              {[
                ["09", "serving teams"],
                ["02", "campuses"],
                ["01", "fellowship"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="font-display text-2xl font-extrabold tracking-[-0.04em] text-[#c2186f]">{value}</dt>
                  <dd className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#6c6570]">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Section>

      <Section
        className="pb-12 sm:pb-16"
        eyebrow="The nine teams"
        title="Find the place where your gift can serve."
        intro="Explore the teams that shape fellowship life. Each one is a way to love people and make room for the work of God on campus."
      >
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-12 md:gap-4">
          {UNITS.map((unit, index) => {
            const photo = unitPhoto(unit.name);
            const span = index === 0 ? "md:col-span-7" : index === 1 ? "md:col-span-5" : index < 5 ? "md:col-span-4" : "md:col-span-3";
            return (
              <ImageFeatureCard
                key={unit.name}
                index={index + 1}
                title={UNIT_DISPLAY_NAMES[unit.name] ?? unit.name}
                body={unit.body}
                photo={photo}
                eyebrow={unit.name === "Academic" ? "Faith and learning" : undefined}
                className={span}
                imageClassName={index < 2 ? "aspect-[16/10]" : "aspect-[4/3]"}
                imagePosition="center 35%"
                priority={index === 0}
              />
            );
          })}
        </div>
        <p className="mt-6 text-[11px] leading-5 text-[#766f79]">
          Unit photographs are from NIFES FUTMinna&apos;s approved media collection. See more of fellowship life in the{" "}
          <Link href="/gallery" className="font-semibold text-[#b01360] hover:text-[#111016]">gallery</Link>.
        </p>
      </Section>

      <PublicCTA
        eyebrow="Take the next step"
        title="Come and serve with us."
        body="You do not need a title or a perfect story to belong. Join the fellowship, meet the community and grow into the place where you can serve."
        primary={{ label: "Join the fellowship", href: "/register" }}
        secondary={{ label: "Member login", href: "/login" }}
        theme="brand"
      />
    </>
  );
}
