import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { Section } from "@/components/public/Section";
import { FAMILIES } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Forums",
  description:
    "The forum system at NIFES FUTMinna: Shalom, Parah, Rehoboth, Glory, Beacon and the FYB Cord rule.",
  path: "/fellowship/families",
});

export default function FamiliesPage() {
  return (
    <>
      <div className="border-b border-[#111016]/10 bg-[#faf7f0]">
        <Container className="py-3">
          <PublicBackLink fallback="/fellowship" label="Fellowship" />
        </Container>
      </div>
      <PageHero
        eyebrow="Forums"
        title="A forum that moves with you."
        intro="Every member belongs to a forum according to their academic level. A forum follows its student group as it progresses, and each campus has its own forum record even where the forum name is shared."
      />

      <Section className="py-16 sm:py-24" eyebrow="The forum structure" title="Belonging that grows with you.">
        <div className="grid gap-0 border-t border-[#dcd2c2]">
          {FAMILIES.map((family) => (
            <article key={family.level} className="grid gap-3 border-b border-[#dcd2c2] py-6 sm:grid-cols-[6rem_1fr] sm:gap-8">
              <p className="font-display text-2xl text-[#c2186f]">{family.level}</p>
              <div>
                <h3 className="font-display text-2xl text-[#17162e]">{family.name}</h3>
                <p className="mt-1 max-w-3xl text-sm leading-7 text-[#625b6d]">{family.note}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-8 text-xs leading-6 text-[#8a8175]">
          Forum information shown here is organisational. Member names, contact details and private forum records are
          not published.
        </p>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="eyebrow">Forum Heads</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">Care at a closer range.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Each forum has a Forum Head who provides care, encourages discipleship and oversees forum membership
              applications. A Forum Head&apos;s administrative access is limited to their own forum; it does not
              extend to another forum or to the whole campus.
            </p>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Forum membership is approved by the Forum Head. A pending or rejected forum application does not
              affect your general membership in NIFES FUTMinna.
            </p>
          </div>
          <div className="rounded-2xl bg-[#17162e] p-7 text-white sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">The FYB Cord rule</p>
            <h3 className="mt-3 font-display text-2xl">One person. Two designations.</h3>
            <p className="mt-4 text-sm leading-7 text-indigo-100/80">
              The FYB Cord is not a separate appointment from the 500L Forum Head. The current 500L Forum Head
              automatically carries the FYB Cord designation, and every Forum Head becomes an FYB Cord when their
              forum reaches 500L. The person remains the Forum Head.
            </p>
            <p className="mt-4 text-sm leading-7 text-indigo-100/70">
              This is represented as a dual designation on the same person, not as a second identity or a separate
              forum-head record.
            </p>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Join a forum" title="Forum membership is a deliberate step.">
        <p className="max-w-3xl text-base leading-8 text-[#4a4558]">
          If you are a registered member, apply to your forum from the member area. The Forum Head reviews the
          application. If you need to change forum, that requires an authorised administrative process rather than a
          self-service switch.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/register" className="rounded-full bg-[#17162e] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#c2186f]">Become a member</Link>
          <Link href="/login" className="rounded-full border border-[#c9bda9] px-6 py-3 text-sm font-bold text-[#17162e]">Member login</Link>
        </div>
      </Section>
    </>
  );
}

import { Container } from "@/components/public/Container";
