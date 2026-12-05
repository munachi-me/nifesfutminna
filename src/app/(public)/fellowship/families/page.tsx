import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { FAMILIES } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Families",
  description:
    "The cohort-family system at NIFES FUTMinna: Parah, Rehoboth, Glory, Beacon, the incoming 100L family and the FYB Cord rule.",
  path: "/fellowship/families",
});

export default function FamiliesPage() {
  return (
    <>
      <PageHero
        eyebrow="Families"
        title="A family that moves with your cohort."
        intro="Every member belongs to a family according to their academic level. Families follow their student cohorts as they progress, and each campus has its own campus-specific family groups even where the family name is shared."
      />

      <Section className="py-16 sm:py-24" eyebrow="The family structure" title="Belonging that grows with you.">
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
          Family information shown here is organisational. Member names, contact details and private family records are
          not published.
        </p>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="eyebrow">Family Heads</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">Care at a closer range.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Each family has a Family Head who provides care, encourages discipleship and oversees family membership
              applications. A Family Head&apos;s administrative access is limited to their own family; it does not
              extend to another family or to the whole campus.
            </p>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Family membership is approved by the Family Head. A pending or rejected family application does not
              affect your general membership in NIFES FUTMinna.
            </p>
          </div>
          <div className="rounded-2xl bg-[#17162e] p-7 text-white sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">The FYB Cord rule</p>
            <h3 className="mt-3 font-display text-2xl">One person. Two designations.</h3>
            <p className="mt-4 text-sm leading-7 text-indigo-100/80">
              The FYB Cord is not a separate appointment from the 500L Family Head. The current 500L Family Head
              automatically carries the FYB Cord designation, and every Family Head becomes an FYB Cord when their
              cohort reaches 500L. The person remains the Family Head.
            </p>
            <p className="mt-4 text-sm leading-7 text-indigo-100/70">
              This is represented as a dual designation on the same person, not as a second identity or a separate
              family-head record.
            </p>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Join a family" title="Family membership is a deliberate step.">
        <p className="max-w-3xl text-base leading-8 text-[#4a4558]">
          If you are a registered member, apply to your cohort family from the member area. The Family Head reviews the
          application. If you need to change family, that requires an authorised administrative process rather than a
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
