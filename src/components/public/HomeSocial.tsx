import { Container } from "./Container";
import { VideoEmbed } from "./VideoEmbed";
import { SocialIcon, SocialLinks } from "./SocialLinks";
import { FEATURED_VIDEOS } from "@/content/media";
import { SOCIALS } from "@/content/site";
import { PublicReveal } from "./PublicReveal";

export function HomeSocial() {
  const video = FEATURED_VIDEOS[0];

  return (
    <section className="bg-[#111016] py-12 text-white sm:py-16">
      <Container className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12">
        <PublicReveal>
          <VideoEmbed title={video.title} embed={video.embed} href={video.href} thumbnail={video.thumbnail} />
        </PublicReveal>
        <PublicReveal delay={90}>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-[#ff9bce]">Official channels</p>
          <h2 className="display-tight mt-3 text-3xl sm:text-4xl">The fellowship, in motion.</h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/65">
            Watch, follow and share what God is doing across GK and Bosso.
          </p>
          <div className="mt-5 divide-y divide-white/10 border-y border-white/10">
            {SOCIALS.map((social) => (
              <a
                key={social.key}
                href={social.href}
                target="_blank"
                rel="noreferrer noopener"
                className="group flex items-center justify-between gap-3 py-3"
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-[#ff9bce]">
                    <SocialIcon platform={social.key} className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ff9bce]">{social.label}</span>
                    <span className="mt-1 block text-sm font-semibold text-white/85">{social.blurb}</span>
                  </span>
                </span>
                <span className="text-white/50 transition group-hover:translate-x-1 group-hover:text-white" aria-hidden>→</span>
              </a>
            ))}
          </div>
          <div className="mt-5">
            <SocialLinks tone="light" />
          </div>
        </PublicReveal>
      </Container>
    </section>
  );
}
