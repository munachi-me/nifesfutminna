import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PhotoCard } from "@/components/public/FellowshipMedia";
import { VideoEmbed } from "@/components/public/VideoEmbed";
import { SocialIcon, SocialLinks } from "@/components/public/SocialLinks";
import { FEATURED_VIDEOS, PHOTOS } from "@/content/media";
import { SOCIALS } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Gallery",
  description: "Photos and videos from NIFES FUTMinna fellowship life across Gidan Kwano and Bosso.",
  path: "/gallery",
});

export default function Gallery() {
  const hero = PHOTOS.find((photo) => photo.key === "website-worship")!;

  return (
    <>
      <PageHero
        eyebrow="Gallery"
        title="The fellowship, in frames."
        intro="Worship, teaching, community and mission, captured by the people who were there."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 28%"
      />

      <section className="py-16 sm:py-24">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Photo journal</p>
              <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl">Life together.</h2>
            </div>
            <p className="max-w-sm text-xs leading-5 text-[#6c6570]">
              Photos and stills come from the official NIFES FUTMinna channels. Each image links to its source and
              shows its publication date.
            </p>
          </div>

          {PHOTOS.length === 0 ? (
            <EmptyState
              title="No photos available at the moment."
              message="New moments from fellowship life will appear here."
            />
          ) : (
            <div className="mt-10 flex flex-wrap justify-center gap-4">
              {PHOTOS.map((photo, index) => (
                <div
                  key={photo.key}
                  className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.75rem)] xl:w-[calc(25%-0.75rem)]"
                >
                  <PhotoCard photo={photo} priority={index < 3} />
                </div>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#111016] py-16 text-white sm:py-24">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Watch</p>
              <h2 className="display-tight mt-4 text-4xl sm:text-5xl">The fellowship, in motion.</h2>
            </div>
            <a href="https://youtube.com/@Nifesfutminnaa" target="_blank" rel="noreferrer noopener" className="text-sm font-bold text-[#ff9bce] hover:text-white">
              YouTube channel ↗
            </a>
          </div>
          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {FEATURED_VIDEOS.slice(0, 2).map((video) => (
              <VideoEmbed key={video.id} title={video.title} embed={video.embed} href={video.href} thumbnail={video.thumbnail} />
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <a href={FEATURED_VIDEOS[2].href} target="_blank" rel="noreferrer noopener" className="text-sm font-bold text-[#ff9bce] hover:text-white">
              {FEATURED_VIDEOS[2].title} ↗
            </a>
            <SocialLinks tone="light" />
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Official channels</p>
            <h2 className="display-tight mt-2 text-3xl text-[#111016]">More from the fellowship.</h2>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {SOCIALS.map((social) => (
                <a key={social.key} href={social.href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-2 text-sm font-bold text-[#111016] hover:text-[#c2186f]">
                  <SocialIcon platform={social.key} className="h-4 w-4 text-[#c2186f]" />
                  {social.label} ↗
                </a>
              ))}
            </div>
          </div>
          <Link href="/contact" className="public-btn public-btn-outline">Media enquiry</Link>
        </Container>
      </section>
    </>
  );
}
