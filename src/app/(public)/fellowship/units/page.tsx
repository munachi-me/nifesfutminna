import { richTextToPlainText } from "@/lib/content/rich-text";
import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { UNITS } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Units",
  description:
    "The nine serving units of NIFES FUTMinna, their purposes and unit-head designations.",
  path: "/fellowship/units",
});

export default function UnitsPage() {
  return (
    <>
      <PageHero
        eyebrow="Serving together"
        title="Every member has a place to serve."
        intro="Units are the serving teams of the fellowship. They are campus-specific, and a member may belong to more than one unit. Unit membership requires approval from the relevant Unit Head."
      />

      <Section className="py-16 sm:py-24" eyebrow="The nine units" title="A place for your gift, discipline and calling.">
        <div className="grid gap-0 border-t border-[#dcd2c2]">
          {UNITS.map((unit, index) => (
            <article key={unit.name} className="grid gap-3 border-b border-[#dcd2c2] py-6 sm:grid-cols-[4rem_1fr_10rem] sm:items-baseline sm:gap-6">
              <span className="font-display text-xl text-[#c2186f]">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="font-display text-2xl text-[#17162e]">{unit.name}</h3>
                <p className="mt-1 text-sm leading-7 text-[#625b6d]">{richTextToPlainText(unit.body, 360)}</p>
              </div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a8175] sm:text-right">{unit.designation}</p>
            </article>
          ))}
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <div className="mx-auto max-w-4xl px-5 sm:px-6">
          <p className="eyebrow">How to join</p>
          <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">Apply from your member dashboard.</h2>
          <p className="mt-4 text-base leading-8 text-[#625b6d]">
            General membership activates immediately when you create an account. Unit membership is a separate step:
            apply to the unit, and the Unit Head reviews your application. You can withdraw a pending application or
            leave a unit later without losing your general membership.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/register" className="rounded-full bg-[#17162e] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#c2186f]">Create an account</Link>
            <Link href="/login" className="rounded-full border border-[#c9bda9] px-6 py-3 text-sm font-bold text-[#17162e]">Member login</Link>
          </div>
        </div>
      </section>
    </>
  );
}
