import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { SocialLinks } from "@/components/public/SocialLinks";
import { FAQS, SITE, SOCIALS } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Contact",
  description:
    "Contact NIFES FUTMinna through the official social channels, the national NIFES office or the service request form.",
  path: "/contact",
});

export default function Contact() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Let&apos;s talk."
        intro="For campus-specific enquiries, reach the chapter through its official social channels. For national NIFES enquiries, use the national office contacts. External organisations can request unit services through the form."
      />

      <Section className="py-16 sm:py-24" eyebrow="Official channels" title="The quickest ways to reach us.">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl bg-[#17162e] p-7 text-white sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">NIFES FUTMinna</p>
            <h2 className="mt-3 font-display text-3xl">Campus fellowship</h2>
            <p className="mt-4 text-sm leading-7 text-indigo-100/80">
              The chapter&apos;s official social handle is @nifesfutminna. A verified public email address and phone
              line for the chapter have not been supplied for publication, so they are not invented here.
            </p>
            <div className="mt-6">
              <SocialLinks tone="light" />
            </div>
            <div className="mt-6 flex flex-wrap gap-4 text-sm font-semibold">
              {SOCIALS.map((social) => (
                <a key={social.key} href={social.href} target="_blank" rel="noreferrer noopener" className="text-indigo-100 hover:text-white">
                  {social.label}
                </a>
              ))}
            </div>
          </div>
          <div className="rounded-3xl border border-[#ded4c4] bg-[#fbf7ef] p-7 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">National NIFES</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e]">National office</h2>
            <dl className="mt-5 grid gap-4 text-sm">
              <div><dt className="font-semibold text-[#17162e]">Email</dt><dd className="mt-1"><a href={`mailto:${SITE.national.email}`} className="public-link">{SITE.national.email}</a></dd></div>
              <div><dt className="font-semibold text-[#17162e]">Phone</dt><dd className="mt-1"><a href={`tel:${SITE.national.phone.replace(/\s/g, "")}`} className="public-link">{SITE.national.phone}</a></dd></div>
              <div><dt className="font-semibold text-[#17162e]">Website</dt><dd className="mt-1"><a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="public-link">nifes.org.ng ↗</a></dd></div>
              <div><dt className="font-semibold text-[#17162e]">Office</dt><dd className="mt-1 text-[#625b6d]">{SITE.national.address}</dd></div>
            </dl>
          </div>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow">External organisations</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">Request a unit service.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Need media coverage, technical support or another approved unit service? Submit a request. It will be
              reviewed by the relevant unit and authorised leadership. You do not need an account.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link href="/services/request" className="rounded-full bg-[#17162e] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#c2186f]">Start a service request</Link>
            <Link href="/services" className="rounded-full border border-[#c9bda9] px-6 py-3 text-sm font-bold text-[#17162e]">See available services</Link>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Questions" title="Before you ask.">
        <div className="grid gap-0 border-t border-[#dcd2c2]">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group border-b border-[#dcd2c2] py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl text-[#17162e] [&::-webkit-details-marker]:hidden">
                {faq.q}
                <span className="text-[#c2186f] transition group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-[#625b6d]">{faq.a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}
