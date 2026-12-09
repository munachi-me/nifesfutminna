import { Container } from "@/components/public/Container";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { PageHero } from "@/components/public/PageHero";
import { PendingButton } from "@/components/PendingButton";
import { findManyAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";
import { campusCoverage, groupServiceTypes } from "@/modules/services/service-catalog";
import { submitServiceRequestAction } from "../../actions";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Service Request Form",
  description: "Submit a service request to NIFES FUTMinna. No account is required.",
  path: "/services/request",
});

export default async function ServiceRequestPage({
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
      <div className="border-b border-[#111016]/10 bg-[#faf7f0]">
        <Container className="py-3">
          <PublicBackLink fallback="/services" label="Services" />
        </Container>
      </div>
      <PageHero
        eyebrow="Service request"
        title="Tell us what you need."
        intro="No account is required. Provide accurate contact details so the relevant unit can follow up. Submitting a request does not guarantee approval."
      />

      <div className="py-16 sm:py-24">
        <Container className="max-w-3xl">
          {submitted ? (
            <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
              <p className="font-bold">Request received.</p>
              <p className="mt-1">Reference: <span className="font-mono">{submitted}</span></p>
              <p className="mt-1">The relevant unit and authorised leadership will review it. You will receive updates by email.</p>
            </div>
          ) : null}
          {errorMessage ? (
            <p className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{errorMessage}</p>
          ) : null}

          <form action={submitServiceRequestAction} className="rounded-3xl border border-[#ded4c4] bg-white p-6 shadow-[0_20px_60px_-40px_rgba(23,22,46,0.35)] sm:p-8">
            <h2 className="font-display text-2xl text-[#17162e]">Request details</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="field-label sm:col-span-2">
                Service
                <select name="serviceName" required className="field">
                  <option value="">Select service</option>
                  {serviceTypes.map((type) => (
                    <option key={type.name} value={type.name}>
                      {type.name} — {campusCoverage(type.campuses)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label sm:col-span-2">
                Campus
                <select name="campusId" required className="field">
                  <option value="">Select campus</option>
                  {campuses.map((campus) => (
                    <option key={campus.id} value={campus.id}>{campus.name}</option>
                  ))}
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
            <PendingButton
              label="Submit request"
                pendingLabel="Submitting request…"
              variant="plain"
              className="public-btn public-btn-dark mt-6"
            />
            <p className="mt-4 text-xs leading-6 text-[#8a8175]">
              Do not include private member information. Your contact details are used only to respond to this request.
            </p>
          </form>
        </Container>
      </div>
    </>
  );
}
