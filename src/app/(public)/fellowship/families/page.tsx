import Image from "next/image";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { PublicCTA } from "@/components/public/PublicCTA";
import { Section } from "@/components/public/Section";
import { PHOTOS } from "@/content/media";
import { FAMILIES } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Forums",
  description: "Forums at NIFES FUTMinna: Shalom, Parah, Rehoboth, Glory and Beacon.",
  path: "/fellowship/families",
});

const FORUM_COPY: Record<string, { label: string; body: string }> = {
  "100L": {
    label: "Freshers",
    body: "A warm beginning for students finding their feet, their people and their place in the fellowship.",
  },
  "200L": {
    label: "Second year",
    body: "A community for settling into campus life, building friendships and growing in personal discipleship.",
  },
  "300L": {
    label: "Third year",
    body: "A space to go deeper in Scripture, take responsibility and encourage one another through a demanding season.",
  },
  "400L": {
    label: "Fourth year",
    body: "A forum for perspective, perseverance and faithful witness as study, vocation and the future come into focus.",
  },
  "500L": {
    label: "Final year",
    body: "A community for finishing well, caring for one another and preparing to carry Christ into the next season.",
  },
};

const FORUM_GIFTS = [
  {
    title: "Friendship",
    body: "Forums make room for real relationships — the kind that notice when someone is missing and celebrate when someone grows.",
  },
  {
    title: "Discipleship",
    body: "Faith is strengthened in conversation, prayer and the steady encouragement of people who are walking the same road.",
  },
  {
    title: "Care",
    body: "A smaller community can carry burdens, ask honest questions and follow up with gentleness and truth.",
  },
] as const;

export default function FamiliesPage() {
  const hero = PHOTOS.find((photo) => photo.key === "social-freshers-community")!;
  const journey = PHOTOS.find((photo) => photo.key === "website-community")!;

  return (
    <>
      <PageHero
        back={<PublicBackLink fallback="/fellowship" label="Fellowship" tone="overlay" />}
        eyebrow="Forums"
        title="A forum that moves with you."
        intro="Every student belongs to a forum with others in the same academic season. It is a smaller community for friendship, care and growing in Christ."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 38%"
      />

      <Section className="py-12 sm:py-16" eyebrow="What a forum is" title="A smaller community for a bigger journey.">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div>
            <p className="max-w-2xl text-sm leading-6 text-[#4d4852]">
              Forums are communities within the fellowship, grouped by academic level. They are where the life of the
              fellowship becomes personal: a familiar face, a prayer partner, a conversation after a meeting and
              someone who checks in when the week is hard.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d4852]">
              A forum follows its cohort as students progress. The name stays with the group, so the relationships
              formed in first year can grow through the whole campus journey.
            </p>
          </div>
          <div className="border-l-2 border-[#c2186f]/45 pl-5">
            <p className="font-display text-xl font-extrabold leading-tight tracking-[-0.03em] text-[#111016]">
              You do not have to find your way alone.
            </p>
            <p className="mt-2 text-sm leading-6 text-[#5c5661]">
              Forums make space for friendship, prayer, honest conversation and the kind of care that helps faith
              become practical.
            </p>
          </div>
        </div>
      </Section>

      <section className="border-y border-[#111016]/15 bg-[#111016] py-12 text-white sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Your forum journey</p>
            <h2 className="display-tight mt-3 text-3xl sm:text-4xl">Belonging that grows with you.</h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-white/70">
              Each forum has its own character because each cohort brings its own people, questions and gifts. The
              fellowship gives them a place to belong and room to grow.
            </p>
            <figure className="relative mt-7 aspect-[4/3] overflow-hidden rounded-[1.3rem] bg-[#211d2b]">
              <Image
                src={journey.src}
                alt={journey.alt}
                fill
                sizes="(min-width: 1024px) 38vw, 100vw"
                className="h-full w-full object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 text-xs font-semibold leading-5 text-white/85">
                {journey.caption}
              </figcaption>
            </figure>
          </div>

          <div>
            {FAMILIES.map((family, index) => {
              const copy = FORUM_COPY[family.level] ?? { label: family.level, body: "" };
              return (
                <article key={family.level} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-4 border-t border-white/15 py-6 first:border-t-0 first:pt-0 sm:gap-6">
                  <span className="font-display text-lg font-extrabold tracking-[-0.04em] text-[#ff9bce]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/55">{family.level}</p>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ff9bce]">{copy.label}</p>
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-3xl">
                      {family.name}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">{copy.body}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      <Section className="py-12 sm:py-16" eyebrow="Life together" title="More than a label on a profile.">
        <div className="grid border-t border-[#111016]/15 sm:grid-cols-3">
          {FORUM_GIFTS.map((gift, index) => (
            <div key={gift.title} className="border-b border-[#111016]/15 py-6 sm:border-b-0 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0 sm:last:pr-0">
              <span className="text-[10px] font-extrabold tracking-[0.18em] text-[#b01360]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-2 font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{gift.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#5c5661]">{gift.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <PublicCTA
        eyebrow="Find your people"
        title="You were not meant to do campus alone."
        body="Join the fellowship, meet your forum and grow with others who are learning to follow Jesus in the same season."
        primary={{ label: "Become a member", href: "/register" }}
        secondary={{ label: "Plan a visit", href: "/contact" }}
      />
    </>
  );
}
