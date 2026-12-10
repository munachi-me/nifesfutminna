import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PHOTOS } from "@/content/media";
import { findManyAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";
import { campusCoverage, groupServiceTypes } from "@/modules/services/service-catalog";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Services",
  description: "Request approved NIFES FUTMinna unit services, including media coverage, for an external event.",
  path: "/services",
});

const STEPS = [
  ["Tell us", "Share the event, date and the service you need."],
  ["Review", "The relevant unit checks availability and fit."],
  ["Decision", "Authorised leadership confirms or declines."],
] as const;

export default async function Services() {
  const serviceTypes = groupServiceTypes(
    await findManyAcross((db) => db.serviceType.findMany({
      where: { isActive: true },
      include: { unit: { include: { campus: true } } },
      orderBy: { name: "asc" },
    })),
  );
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;

  return (
    <>
      <PageHero
        eyebrow="Service requests"
        title="Ask a unit to serve."
        intro="External individuals and organisations can request approved unit services, such as media coverage."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 30%"
      />

      <section className="py-16 sm:py-24">
        <Container>
          <p className="eyebrow">Available services</p>
          <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl">What can be requested.</h2>
          {serviceTypes.length === 0 ? (
            <EmptyState
              title="No service types are listed at the moment."
              message="You can still send an enquiry through the request form and the team will respond."
              action={<Link href="/services/request" className="public-link inline-flex text-sm">Send an enquiry →</Link>}
            />
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {serviceTypes.map((type) => (
                <article key={type.name} className="rounded-2xl border border-[#111016]/15 bg-[#faf7f0] p-6">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#c2186f]">{campusCoverage(type.campuses)} campus</p>
                  <h3 className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em] text-[#111016]">{type.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#5c5661]">{type.description ?? "Available on request."}</p>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#ece4d6] py-16 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="display-tight mt-4 text-3xl text-[#111016] sm:text-4xl">A request, a review, a decision.</h2>
            <p className="mt-4 text-sm leading-6 text-[#5c5661]">Submitting a request does not guarantee approval.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {STEPS.map(([title, body], index) => (
              <div key={title} className="border-t border-[#111016]/20 pt-4">
                <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#c2186f]">0{index + 1}</span>
                <h3 className="mt-2 font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#5c5661]">{body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="flex flex-col gap-5 rounded-[1.5rem] bg-[#111016] p-7 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Ready?</p>
            <h2 className="display-tight mt-2 text-3xl sm:text-4xl">Tell us about your event.</h2>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/services/request" className="public-btn public-btn-light">Start a request</Link>
            <Link href="/contact" className="public-btn public-btn-ghost">Contact us</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
