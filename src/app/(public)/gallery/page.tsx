import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { SocialLinks } from "@/components/public/SocialLinks";
import { GALLERY_CATEGORIES, MEDIA_POLICY, SOCIALS } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Gallery and Media",
  description:
    "Fellowship media at NIFES FUTMinna, the chapter's official social channels and the standards used for publishing photographs and videos.",
  path: "/gallery",
});

const PANEL_STYLES = [
  "bg-[#17162e] text-white",
  "bg-[#c2186f] text-white",
  "bg-[#e8dfcf] text-[#17162e]",
  "bg-[#3b3b98] text-white",
];

export default function GalleryPage() {
  return (
    <>
      <PageHero
        eyebrow="Gallery and media"
        title="The life we share, told with care."
        intro="Photographs and videos help tell the story of what God is doing in the fellowship. We publish media only when the chapter or the original owner has given permission for reuse."
      />

      <Section className="py-16 sm:py-24" eyebrow="Media library" title="A gallery being curated with permission.">
        <div className="grid gap-4 md:grid-cols-2">
          {GALLERY_CATEGORIES.map((category, index) => (
            <article key={category.title} className={`relative overflow-hidden rounded-3xl p-7 sm:p-9 ${PANEL_STYLES[index]}`}>
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border border-current opacity-10" />
              <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-70">0{index + 1}</p>
              <h2 className="mt-3 font-display text-3xl">{category.title}</h2>
              <p className="mt-3 max-w-md text-sm leading-7 opacity-80">{category.body}</p>
              <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] opacity-60">Approved media pending</p>
            </article>
          ))}
        </div>
        <div className="mt-8 rounded-2xl border border-dashed border-[#c9bda9] bg-white/60 p-6">
          <p className="font-display text-2xl text-[#17162e]">Why are there no photographs yet?</p>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-[#625b6d]">
            Public social posts are not automatically free to download and republish. We are not scraping Facebook,
            Instagram or TikTok, and we will not use stock photographs as if they were fellowship events. Approved
            photographs will be uploaded to the chapter&apos;s Cloudinary account with captions, alt text and
            permission records.
          </p>
          <Link href="/contact" className="public-link mt-4 inline-flex text-sm">Offer approved media →</Link>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
            <div>
              <p className="eyebrow">Official channels</p>
              <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">See what the chapter is sharing.</h2>
              <p className="mt-4 text-base leading-8 text-[#625b6d]">
                The official handle is <strong>@nifesfutminna</strong>. Follow the fellowship for current posts,
                short videos and event highlights. We link to the platforms instead of embedding third-party media
                without consent.
              </p>
              <div className="mt-6">
                <SocialLinks tone="dark" />
              </div>
            </div>
            <div className="grid gap-3">
              {SOCIALS.map((social) => (
                <a
                  key={social.key}
                  href={social.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[#ded4c4] bg-white px-5 py-4 transition hover:border-[#c2186f]"
                >
                  <span>
                    <span className="block font-semibold text-[#17162e]">{social.label}</span>
                    <span className="block text-xs text-[#8a8175]">{social.handle}</span>
                  </span>
                  <span className="text-sm font-bold text-[#c2186f]">Open ↗</span>
                </a>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Media standards" title="How we handle fellowship media.">
        <div className="grid gap-5 md:grid-cols-2">
          {MEDIA_POLICY.map((item) => (
            <p key={item} className="border-t border-[#dcd2c2] pt-4 text-sm leading-7 text-[#4a4558]">{item}</p>
          ))}
        </div>
      </Section>
    </>
  );
}
