import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { CORE_VALUES, SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Core Values",
  description:
    "The ten core values of the Nigeria Fellowship of Evangelical Students and what they mean for campus discipleship.",
  path: "/about/core-values",
});

export default function CoreValuesPage() {
  return (
    <>
      <PageHero
        eyebrow="Core values"
        title="Ten convictions, not ten slogans."
        intro="NIFES holds ten national core values. They shape how students are taught, how leaders are formed and how the fellowship engages the campus and the world."
      />

      <Section className="py-16 sm:py-24" eyebrow="The values" title="What we are committed to.">
        <div className="grid gap-0 border-t border-[#dcd2c2]">
          {CORE_VALUES.map((value, index) => (
            <article key={value.title} className="grid gap-4 border-b border-[#dcd2c2] py-7 sm:grid-cols-[5rem_1fr] sm:gap-8">
              <span className="font-display text-2xl text-[#c2186f]">{String(index + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="font-display text-2xl text-[#17162e] sm:text-3xl">{value.title}</h3>
                <p className="mt-2 max-w-3xl text-sm leading-7 text-[#625b6d] sm:text-base sm:leading-8">{value.body}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-8 text-xs leading-6 text-[#8a8175]">
          Summaries are adapted from the official NIFES Core Values page. Read the original at{" "}
          <a href={SITE.national.valuesUrl} target="_blank" rel="noreferrer noopener" className="underline decoration-[#d8a4bf] underline-offset-4 hover:text-[#c2186f]">
            nifes.org.ng/core-values
          </a>.
        </p>
      </Section>
    </>
  );
}
