import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { GalleryBento } from "@/components/public/GalleryBento";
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
  const hero = PHOTOS.find((photo) => photo.key === "social-freshers-worship")!;
  const youtube = SOCIALS.find((social) => social.key === "youtube")!;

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

      <section className="py-12 sm:py-16">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Photo journal</p>
              <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Life together.</h2>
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
            <GalleryBento photos={PHOTOS} />
          )}
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#111016] py-12 text-white sm:py-16">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Watch</p>
              <h2 className="display-tight mt-3 text-3xl sm:text-4xl">The fellowship, in motion.</h2>
            </div>
            <a href={youtube.href} target="_blank" rel="noreferrer noopener" className="text-sm font-bold text-[#ff9bce] hover:text-white">
              YouTube channel ↗
            </a>
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-2">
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

      <section className="py-12 sm:py-16">
        <Container className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Official channels</p>
            <h2 className="display-tight mt-2 text-2xl text-[#111016] sm:text-3xl">More from the fellowship.</h2>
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
