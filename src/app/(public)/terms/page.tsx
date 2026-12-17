import Link from "next/link";
import { PolicyDocument, type PolicySection } from "@/components/public/PolicyDocument";
import { SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Terms of Use",
  description: "Terms for using the NIFES FUTMinna website and member platform.",
  path: "/terms",
});

const sections: PolicySection[] = [
  {
    id: "using-the-website",
    title: "Using this website",
    summary: "The NIFES FUTMinna website is a public window into the life of the fellowship and a secure home for member services.",
    content: (
      <>
        <p>
          You may use this website to learn about the fellowship, explore fellowship life, submit a service or prayer
          request, and access the member platform if you have an account. Use the site lawfully and do not interfere
          with its operation or with another person&apos;s use of it.
        </p>
        <p>
          Public content may be updated as fellowship activities change. Links to external websites are provided for
          convenience; those websites have their own terms and privacy practices.
        </p>
      </>
    ),
  },
  {
    id: "membership-accounts",
    title: "Membership accounts",
    content: (
      <>
        <p>
          Creating an account activates general NIFES FUTMinna membership. Some unit and forum participation is subject
          to approval by the relevant fellowship leader, and participation in a particular team may depend on the needs
          and capacity of that team.
        </p>
        <p>
          Keep your login details private and do not share your account. You are responsible for activity carried out
          through your account. Tell the fellowship promptly if you believe your account has been used without your
          permission.
        </p>
        <p>
          Keep the information in your profile accurate and current, especially your contact details, campus, department
          and academic level. You can update most profile information from the member area.
        </p>
      </>
    ),
  },
  {
    id: "respectful-conduct",
    title: "Respectful conduct",
    content: (
      <>
        <p>
          Treat other members, leaders, visitors and service requesters with respect. Do not use the platform to
          harass, threaten, abuse, demean or discriminate against anyone.
        </p>
        <p>
          Do not impersonate another person, submit false information, send spam, or use fellowship channels to promote
          unrelated commercial activity. Fellowship communications should reflect the character of Christ and the
          purpose of the fellowship.
        </p>
      </>
    ),
  },
  {
    id: "information-you-submit",
    title: "Information you submit",
    content: (
      <>
        <p>
          Provide accurate information in registration forms, profile fields, prayer requests, service requests and
          other public forms. Do not submit another person&apos;s private information without their permission.
        </p>
        <p>
          Service requests and prayer requests may be read by the fellowship team responsible for responding. Do not
          include passwords, financial details or other sensitive information that is not needed for your request.
        </p>
      </>
    ),
  },
  {
    id: "uploads-and-media",
    title: "Uploads and media",
    content: (
      <>
        <p>
          Upload only files that are lawful, relevant to fellowship activities and yours to share. You must have the
          necessary permission to upload a photograph, document or other material.
        </p>
        <p>
          Images and PDF documents are supported. Audio and video uploads are not accepted. Files must pass the
          platform&apos;s type and size checks. Do not upload malware, harmful content or private documents that you do
          not intend to share with the appropriate audience.
        </p>
        <p>
          Profile photographs are public profile content. Other files should be shared only with the audience for which
          they are intended.
        </p>
      </>
    ),
  },
  {
    id: "attendance-and-check-in",
    title: "Attendance and check-in",
    content: (
      <>
        <p>
          Attendance check-in is tied to a specific fellowship event. Do not check in on behalf of another person or
          share a check-in code to create an attendance record for someone who is not present.
        </p>
        <p>
          Authorized leaders may correct attendance records where necessary. A check-in records that an account was used
          for an event; it is not a substitute for responsible supervision or an event&apos;s own safety arrangements.
        </p>
      </>
    ),
  },
  {
    id: "service-requests",
    title: "Service requests",
    content: (
      <>
        <p>
          Submitting a service request does not guarantee approval. The relevant unit and fellowship leadership review
          each request and may contact you for more information.
        </p>
        <p>
          Provide accurate contact details and enough information for the team to understand the request. Do not submit
          private member data through a public request form.
        </p>
      </>
    ),
  },
  {
    id: "privacy",
    title: "Privacy",
    content: (
      <p>
        Our <Link href="/privacy" className="public-link">Privacy Policy</Link> explains what information we collect,
        why we need it and who may see it. It forms part of these terms.
      </p>
    ),
  },
  {
    id: "unauthorized-access",
    title: "Unauthorized access",
    content: (
      <>
        <p>
          Do not attempt to access an account, page, file or record that you are not authorized to use. Do not bypass
          access controls, scrape private information or interfere with the security of the platform.
        </p>
        <p>
          The fellowship may restrict or suspend access where necessary to protect members, fellowship records or the
          platform.
        </p>
      </>
    ),
  },
  {
    id: "changes-and-contact",
    title: "Changes and contact",
    content: (
      <>
        <p>
          We may update these terms when fellowship practice or the platform changes. The current version will remain
          available on this page.
        </p>
        <p>
          Questions about these terms can be sent to{" "}
          <a href={`mailto:${SITE.email}`} className="public-link">{SITE.email}</a>.
        </p>
      </>
    ),
  },
];

export default function Terms() {
  return (
    <PolicyDocument
      eyebrow="Terms"
      title="A shared platform needs shared standards."
      intro="These terms explain how to use the NIFES FUTMinna website and member platform responsibly, what you can expect from the fellowship and what the fellowship expects from you."
      sections={sections}
    />
  );
}
