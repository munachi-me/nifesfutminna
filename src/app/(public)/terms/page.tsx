import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Prose } from "@/components/public/Section";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms of Use",
  description: "Terms for using the NIFES FUTMinna website and member platform.",
  path: "/terms",
});

export default function Terms() {
  return (
    <>
      <PageHero
        eyebrow="Terms"
        title="A shared platform needs shared standards."
        intro="These terms cover membership accounts, administrative access, uploads and service requests."
      />
      <div className="py-16 sm:py-24">
        <Container className="max-w-3xl">
          <Prose>
            <h2 className="font-display text-3xl text-[#17162e]">Accounts</h2>
            <p>
              Accounts are for NIFES FUTMinna members and authorised users. General membership activates automatically
              on registration. Unit and family membership require approval from the relevant Unit Head or Family Head.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Administrative access</h2>
            <p>
              Administrative access is limited to approved designations and scopes. Tags identify a role but do not
              grant access by themselves. Attempting to access another campus, unit or family without authorisation is
              prohibited.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Uploads</h2>
            <p>
              Uploads must be lawful and relevant to fellowship activities. Audio and video uploads are not accepted.
              Files must pass type and size validation. Private documents must not be shared publicly.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Attendance</h2>
            <p>
              Attendance check-in is tied to a specific event and duplicate check-ins are rejected. Authorised leaders
              may correct attendance records, and corrections are audited.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Service requests</h2>
            <p>
              Submitting a service request does not guarantee approval. The relevant unit and authorised leadership
              review each request. Requesters must provide accurate contact information and must not submit private
              member data.
            </p>
          </Prose>
        </Container>
      </div>
    </>
  );
}
