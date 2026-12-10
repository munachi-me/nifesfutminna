import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PendingButton } from "@/components/PendingButton";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PHOTOS } from "@/content/media";
import { findManyAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";
import { campusCoverage, groupServiceTypes } from "@/modules/services/service-catalog";
import { submitServiceRequestAction } from "../actions";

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

export default async function Services({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const { submitted, error } = await searchParams;
  const [serviceTypeRows, campuses] = await Promise.all([
    findManyAcross((db) => db.serviceType.findMany({
      where: { isActive: true },
      include: { unit: { include: { campus: true } } },
      orderBy: { name: "asc" },
    })),
    findManyAcross(
      (db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } }),
      { dedupeBy: (campus) => campus.key, sort: (a, b) => a.sortOrder - b.sortOrder },
    ),
  ]);
  const serviceTypes = groupServiceTypes(serviceTypeRows);
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;
  const errorMessage =
    error === "SERVICE_NOT_AVAILABLE_FOR_CAMPUS"
      ? "That service is not available at the selected campus. Choose another campus or service."
      : error === "CAMPUS_REQUIRED"
        ? "Select the campus where the service is needed."
        : error
          ? `Could not submit (${error}). Check the required fields and try again.`
          : null;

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
              action={<Link href="#request" className="public-link inline-flex text-sm">Send an enquiry →</Link>}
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

      <section id="request" className="scroll-mt-24 border-t border-[#111016]/15 bg-[#ece4d6] py-16 sm:py-20">
        <Container className="max-w-3xl">
          <div className="mb-6">
            <p className="eyebrow">Start a request</p>
            <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Tell us about your event.</h2>
            <p className="mt-3 text-sm leading-6 text-[#5c5661]">No account is required. Submitting a request does not guarantee approval.</p>
          </div>
          {submitted ? (
            <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900" role="status">
              <p className="font-bold">Request received.</p>
              <p className="mt-1">Reference: <span className="font-mono">{submitted}</span></p>
              <p className="mt-1">The relevant unit and authorised leadership will review it. You will receive updates by email.</p>
            </div>
          ) : null}
          {errorMessage ? <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{errorMessage}</p> : null}
          <form action={submitServiceRequestAction} className="rounded-3xl border border-[#ded4c4] bg-white p-6 shadow-[0_20px_60px_-40px_rgba(23,22,46,0.35)] sm:p-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="field-label sm:col-span-2">
                Service
                <select name="serviceName" required className="field">
                  <option value="">Select service</option>
                  {serviceTypes.map((type) => (
                    <option key={type.name} value={type.name}>{type.name} — {campusCoverage(type.campuses)}</option>
                  ))}
                </select>
              </label>
              <label className="field-label sm:col-span-2">
                Campus
                <select name="campusId" required className="field">
                  <option value="">Select campus</option>
                  {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
                </select>
              </label>
              <label className="field-label">
                Event date and time <span className="font-normal text-slate-400">(optional)</span>
                <input name="eventDateTime" type="datetime-local" className="field" />
              </label>
              <label className="field-label">
                Phone <span className="font-normal text-slate-400">(optional)</span>
                <input name="requesterPhone" className="field" />
              </label>
              <label className="field-label">
                Full name
                <input name="requesterName" required className="field" />
              </label>
              <label className="field-label">
                Email
                <input name="requesterEmail" type="email" required className="field" />
              </label>
              <label className="field-label sm:col-span-2">
                Organisation <span className="font-normal text-slate-400">(optional)</span>
                <input name="externalOrg" className="field" />
              </label>
              <label className="field-label sm:col-span-2">
                Details
                <textarea name="details" required rows={6} className="field" placeholder="Describe the event, audience, location and the support you need." />
              </label>
            </div>
            <PendingButton label="Submit request" pendingLabel="Submitting request…" variant="plain" className="public-btn public-btn-dark mt-6" />
            <p className="mt-4 text-xs leading-6 text-[#8a8175]">Do not include private member information. Your contact details are used only to respond to this request.</p>
          </form>
        </Container>
      </section>
    </>
  );
}
