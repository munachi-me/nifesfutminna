import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { PublicCTA } from "@/components/public/PublicCTA";
import { Section } from "@/components/public/Section";
import { PHOTOS } from "@/content/media";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Discipleship Cell Groups (DCG)",
  description:
    "Discipleship Cell Groups at NIFES FUTMinna: Bible study, care and accountability, currently at the GK campus.",
  path: "/fellowship/dcg",
});

const DCG_RHYTHM = [
  {
    title: "Study",
    body: "Scripture is opened plainly and discussed honestly. The aim is not to finish a page, but to let the Word shape how we think, speak and live.",
  },
  {
    title: "Care",
    body: "A smaller group can notice the person behind the attendance record. Members pray for real needs, follow up with gentleness and carry one another's burdens.",
  },
  {
    title: "Accountability",
    body: "Growth becomes practical when someone can ask how the week went. DCG makes room for honest friendship that helps faith move from intention to action.",
  },
] as const;

export default function DcgPage() {
  const hero = PHOTOS.find((photo) => photo.key === "website-bible-study")!;
  const prayer = PHOTOS.find((photo) => photo.key === "social-prayer")!;

  return (
    <>
      <PageHero
        back={<PublicBackLink fallback="/fellowship" label="Fellowship" tone="overlay" />}
        eyebrow="Discipleship Cell Groups"
        title="Small enough to know you. Serious enough to change you."
        intro="DCG stands for Discipleship Cell Group. These are smaller fellowship settings where students study Scripture, pray, care for one another and practise accountability. DCG currently operates at the GK campus."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 45%"
      />

      <Section className="py-12 sm:py-16" eyebrow="What DCG is" title="A smaller room for a deeper walk.">
        <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <p className="max-w-2xl text-sm leading-6 text-[#4d4852]">
              A large gathering can teach, inspire and unite. It cannot easily notice the student who is quietly
              drifting, the new believer who has questions or the leader who is carrying too much. Smaller groups make
              care possible.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d4852]">
              In DCG, Bible study becomes conversation, prayer becomes specific and discipleship becomes a
              relationship rather than a programme. It is one of the ways NIFES FUTMinna helps students grow into
              mature followers of Jesus.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d4852]">
              A gathering is simple: open Scripture, pray together, talk honestly and carry what you learn into the
              week.
            </p>
          </div>
          <figure className="relative aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-[#111016]">
            <Image
              src={prayer.src}
              alt={prayer.alt}
              fill
              sizes="(min-width: 1024px) 46vw, 100vw"
              className="h-full w-full object-cover"
              style={{ objectPosition: "center 40%" }}
            />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-5 text-xs font-semibold leading-5 text-white/85">
              {prayer.caption}
            </figcaption>
          </figure>
        </div>
      </Section>

      <section className="border-y border-[#111016]/15 bg-[#111016] py-12 text-white sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Inside a gathering</p>
            <h2 className="display-tight mt-3 text-3xl sm:text-4xl">Scripture. Prayer. People.</h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-white/70">
              DCG is not a performance space. It is a place to bring questions, practise obedience and be known.
            </p>
          </div>
          <div>
            {DCG_RHYTHM.map((item, index) => (
              <article key={item.title} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-5 border-t border-white/15 py-6 first:border-t-0 first:pt-0 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-7">
                <span className="font-display text-xl font-extrabold tracking-[-0.04em] text-[#ff9bce]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-display text-2xl font-extrabold tracking-[-0.04em] text-white">{item.title}</h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">{item.body}</p>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <Section className="py-12 sm:py-16" eyebrow="Availability" title="Currently at GK Campus.">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
          <div>
            <p className="max-w-2xl text-sm leading-6 text-[#4d4852]">
              DCG is part of fellowship life at Gidan Kwano. It does not currently operate at Bosso, and this page
              reflects that current availability.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d4852]">
              Members can sign in to see the DCG information available to them. Public pages do not publish private
              group assignments, meeting details or member information.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/login" className="public-btn public-btn-dark">Member login</Link>
              <Link href="/contact" className="public-btn public-btn-outline">Ask a question</Link>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-[1.3rem] bg-[#fbf7ef] p-6 ring-1 ring-[#111016]/10 sm:p-8">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#b01360]">Discipleship Cell Groups</p>
            <p className="mt-3 font-display text-5xl font-extrabold leading-none tracking-[-0.06em] text-[#111016]">GK</p>
            <p className="mt-3 text-sm font-bold text-[#111016]">Gidan Kwano Campus</p>
            <p className="mt-1 text-xs leading-5 text-[#6c6570]">Small groups. Open Scripture. Honest prayer.</p>
          </div>
        </div>
      </Section>

      <PublicCTA
        eyebrow="Go deeper"
        title="Growth is better together."
        body="Join the fellowship and take the next step into a smaller community where Scripture, prayer and friendship can become personal."
        primary={{ label: "Join the fellowship", href: "/register" }}
        secondary={{ label: "Member login", href: "/login" }}
        theme="brand"
      />
    </>
  );
}
