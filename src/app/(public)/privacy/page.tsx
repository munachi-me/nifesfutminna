import { PolicyDocument, type PolicySection } from "@/components/public/PolicyDocument";
import { SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy",
  description: "How NIFES FUTMinna collects, uses and protects personal information.",
  path: "/privacy",
});

const sections: PolicySection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    summary: "NIFES FUTMinna is the campus chapter of the Nigeria Fellowship of Evangelical Students at the Federal University of Technology, Minna.",
    content: (
      <>
        <p>
          This policy explains how we handle personal information on the NIFES FUTMinna public website and member
          platform. It applies to visitors, members and anyone who submits a form or service request to the fellowship.
        </p>
        <p>
          If you have a question about this policy or about information we hold, contact us at{" "}
          <a href={`mailto:${SITE.email}`} className="public-link">{SITE.email}</a>.
        </p>
      </>
    ),
  },
  {
    id: "information-we-collect",
    title: "Information we collect",
    summary: "We collect the information needed to operate membership, fellowship life and the services offered through the platform.",
    content: (
      <>
        <p>When you create or use a member account, we may collect:</p>
        <ul className="list-disc space-y-2 pl-5 marker:text-[#c2186f]">
          <li>Your name, username, email address and phone number.</li>
          <li>Your gender, campus, department, academic level and location.</li>
          <li>An optional matric number, birthday day and month, and profile photograph.</li>
          <li>Your unit and forum memberships, attendance records and service requests.</li>
          <li>Files you upload, together with basic information about the file and who uploaded it.</li>
          <li>Account and session information needed to keep your account secure.</li>
        </ul>
        <p>
          Some information is optional. You can use the member area to update your profile, change your academic level
          and choose whether your birthday appears to other members.
        </p>
      </>
    ),
  },
  {
    id: "why-we-use-it",
    title: "Why we use your information",
    content: (
      <>
        <p>We use personal information to:</p>
        <ul className="list-disc space-y-2 pl-5 marker:text-[#c2186f]">
          <li>Create and maintain your membership account.</li>
          <li>Place you in the appropriate forum and support unit participation.</li>
          <li>Record attendance and help authorized leaders care for members.</li>
          <li>Send account, fellowship and event notifications you are entitled to receive.</li>
          <li>Respond to service requests, prayer requests and enquiries.</li>
          <li>Prepare fellowship reports and keep accurate historical records.</li>
          <li>Protect the platform, members and fellowship activities from misuse.</li>
        </ul>
        <p>We do not sell personal information.</p>
      </>
    ),
  },
  {
    id: "what-others-can-see",
    title: "What other people can see",
    summary: "Your profile helps fellowship feel personal without publishing private contact details.",
    content: (
      <>
        <p>
          Other members can see appropriate profile information such as your name, campus, department, academic level,
          forum and unit memberships, and profile photograph. This helps members recognise and connect with one another.
        </p>
        <p>
          Contact details, matric number and location are restricted. They are available to you and to authorized
          fellowship leaders who need them for their responsibilities. Official contact details for campus leadership
          may be published on public leadership pages where those leaders have shared them.
        </p>
        <p>
          You can choose whether your birthday is visible to other members; use the profile setting to hide it.
          Attendance records are private to you and authorized administrators. Public pages do not publish member
          contact details, private forum records or individual attendance.
        </p>
      </>
    ),
  },
  {
    id: "birthdays-and-public-flyers",
    title: "Birthdays and public flyers",
    summary: "Birthdays are celebrated in the member portal and, for members who opt in, on a public birthday page.",
    content: (
      <>
        <p>
          We store only your birthday day and month. We do not ask for or store your birth year. On your birthday
          (Africa/Lagos), the platform may prepare a branded NIFES FUTMinna birthday flyer for the member portal.
        </p>
        <p>
          Public birthday publication is a separate choice from the member birthday list. It is on by default and can be
          turned off at any time from your profile or privacy settings. When it is on, the public birthday page and
          shareable flyer may show your name, profile photograph, campus, forum and unit. Contact details, birth year,
          matric number, attendance and private records are never included.
        </p>
        <p>
          Authorized campus administrators can hide or exclude an individual flyer for welfare, safety or data
          protection reasons. Public flyer images are stored as public assets; when you opt out or an administrator
          excludes a flyer, the public record is unpublished and the generated asset is removed where possible.
        </p>
      </>
    ),
  },
  {
    id: "files-and-photographs",
    title: "Files and photographs",
    content: (
      <>
        <p>
          Profile photographs are treated as public profile content so they can appear in member directories and
          fellowship leadership pages. Other uploaded files keep the access rules of the programme, unit, forum or
          request they belong to.
        </p>
        <p>
          Private documents require an authenticated and authorized viewer. Public gallery photographs are published
          only where the chapter or the original owner has given permission for reuse. We keep records of file
          ownership and uploads so files can be managed responsibly.
        </p>
      </>
    ),
  },
  {
    id: "cookies-and-storage",
    title: "Cookies and browser storage",
    content: (
      <>
        <p>
          We use essential cookies to keep you signed in and to remember the campus context you are working in. The
          site also uses browser storage for preferences such as light or dark appearance and the member sidebar state.
        </p>
        <p>We do not use advertising cookies or sell browsing information to advertisers.</p>
      </>
    ),
  },
  {
    id: "service-providers",
    title: "Service providers",
    content: (
      <>
        <p>
          We use trusted service providers for hosting, database services, file storage and email delivery. They process
          information on our behalf and are expected to protect it. Access to personal information is limited to people
          and services that need it to operate the fellowship platform.
        </p>
        <p>We do not share personal information with third parties for their own marketing.</p>
      </>
    ),
  },
  {
    id: "retention-and-deletion",
    title: "Retention and account deletion",
    content: (
      <>
        <p>
          Your account remains active while you use the platform. You can request account deletion from the account
          settings area. A request is reviewed by an authorized administrator before any action is taken.
        </p>
        <p>
          If a deletion request is approved, your account is deactivated and your personal profile details are removed
          or anonymised. Your profile photograph and active memberships are removed. Required attendance and operational
          records are retained so fellowship reports and historical records remain accurate, but they are no longer
          presented through a public member profile.
        </p>
        <p>
          We do not publish a fixed retention period because different records are kept for different operational and
          reporting purposes.
        </p>
      </>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices and contact",
    content: (
      <>
        <p>
          You can update your profile, academic level, photograph and birthday visibility from the member area. If you
          need a correction that is not available in the portal, contact the fellowship through its official channels.
        </p>
        <p>
          For privacy questions, corrections or concerns, email{" "}
          <a href={`mailto:${SITE.email}`} className="public-link">{SITE.email}</a>. We will review your message and
          respond through the appropriate fellowship channel.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    content: (
      <p>
        We may update this page when fellowship practice or the platform changes. The current version will remain
        available here so members and visitors can understand how information is handled.
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <PolicyDocument
      eyebrow="Privacy"
      title="Your information is treated as a responsibility."
      intro="This page explains what information NIFES FUTMinna collects, why we need it, who may see it and the choices available to you. It is written for members, parents and visitors, not only for administrators."
      sections={sections}
    />
  );
}
