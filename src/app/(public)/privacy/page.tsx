import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Prose } from "@/components/public/Section";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Privacy",
  description: "How NIFES FUTMinna handles member information, attendance records, files and email.",
  path: "/privacy",
});

export default function Privacy() {
  return (
    <>
      <PageHero
        eyebrow="Privacy"
        title="Your information is treated as a responsibility."
        intro="This page explains the information the fellowship collects, why it is collected and how access is restricted."
      />
      <div className="py-16 sm:py-24">
        <Container className="max-w-3xl">
          <Prose>
            <h2 className="font-display text-3xl text-[#17162e]">What we collect</h2>
            <p>
              We collect the information needed to operate fellowship membership: name, email, phone, gender, campus,
              department, academic level, location and an optional profile picture. Matric number is optional.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Who can see it</h2>
            <p>
              Contact details and attendance records are restricted, except that phone numbers for members of the
              Campus Main House Executive Council are published so members and visitors can reach their executives.
              Members can see appropriate profile information such as name, campus, department, academic level, forum
              and unit memberships. Campus-restricted records are not available to administrators of the other campus
              unless a system-level permission is explicitly granted.
            </p>
            <p>
              Leadership designations identify responsibility. They do not automatically grant access to private
              records. Administrative access is scoped to a campus, forum or unit.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Files and media</h2>
            <p>
              Uploaded files are stored with Cloudinary through a server-side storage module. Private documents require
              authenticated access. We keep audit records for sensitive administrative actions and file uploads or
              deletions. Public gallery media is published only with permission.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Email</h2>
            <p>
              Email is sent through the fellowship&apos;s Gmail account for initial operations. Credentials are
              server-side only and are never exposed to the browser.
            </p>
            <h2 className="pt-4 font-display text-3xl text-[#17162e]">Your choices</h2>
            <p>
              You can update your academic level and profile information from the member area. To request a correction
              or deletion that is not available in the portal, contact the fellowship through its official channels.
            </p>
          </Prose>
        </Container>
      </div>
    </>
  );
}
