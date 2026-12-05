import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Services",
  description:
    "Request approved NIFES FUTMinna unit services, including media coverage, for an external event or organisation.",
  path: "/services",
});

export default async function Services() {
  const serviceTypes = await prisma.serviceType.findMany({ where: { isActive: true }, include: { unit: true }, orderBy: { name: "asc" } });

  return (
    <>
      <PageHero
        eyebrow="Service requests"
        title="Ask a unit to serve your event."
        intro="External individuals and organisations may request approved NIFES FUTMinna unit services, such as media coverage for an event. Requests are reviewed by the relevant unit and authorised leadership."
      />

      <Section className="py-16 sm:py-24" eyebrow="Available services" title="What can be requested.">
        {serviceTypes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#c9bda9] bg-white/60 p-8">
            <p className="font-display text-2xl text-[#17162e]">No service types are currently listed.</p>
            <p className="mt-2 text-sm leading-7 text-[#625b6d]">You can still send an enquiry through the request form; authorised leaders will review it.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {serviceTypes.map((type) => (
              <article key={type.id} className="rounded-2xl bg-white p-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c2186f]">{type.unit ? `${type.unit.name} unit` : "Fellowship-wide"}</p>
                <h2 className="mt-2 font-display text-2xl text-[#17162e]">{type.name}</h2>
                <p className="mt-2 text-sm leading-7 text-[#625b6d]">{type.description ?? "Available on request."}</p>
              </article>
            ))}
          </div>
        )}
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">A request, a review, a decision.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Submit the details of your event and the service you need. The relevant unit reviews the request, and
              authorised leadership makes the final decision. Submitting a request does not guarantee approval.
            </p>
            <p className="mt-4 text-sm leading-7 text-[#8a8175]">
              Do not include private member information in a public service request.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/services/request" className="rounded-full bg-[#17162e] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#c2186f]">Start a request</Link>
            <Link href="/contact" className="rounded-full border border-[#c9bda9] px-6 py-3 text-sm font-bold text-[#17162e]">Contact the fellowship</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
