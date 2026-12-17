import Image from "next/image";
import Link from "next/link";
import { CAMPUS_PHOTOS } from "@/content/media";
import { Section } from "./Section";
import { PublicReveal } from "./PublicReveal";

type CampusSummary = {
  id: string;
  key: string;
  name: string;
};

const MAPS: Record<string, string> = {
  GK: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Gidan+Kwano",
  BOSSO: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Bosso",
};

export function CampusesSection({ campuses }: { campuses: CampusSummary[] }) {
  const ordered = [...campuses].sort((a, b) => (a.key === "GK" ? -1 : b.key === "GK" ? 1 : 0));

  return (
    <Section
      className="pb-12 sm:pb-16"
      eyebrow="Two campuses"
      title="Find your people."
      intro="One fellowship, two campus communities. Each has its own leadership, units, families and weekly rhythm."
    >
      <div className="grid gap-4 lg:grid-cols-2">
        {ordered.map((campus, index) => {
          const photo = campus.key === "GK" ? CAMPUS_PHOTOS.GK : CAMPUS_PHOTOS.BOSSO;
          return (
            <PublicReveal key={campus.id} delay={index * 90} className="h-full">
            <Link
              href={`/campuses/${campus.key.toLowerCase()}`}
              className="group relative block min-h-[22rem] overflow-hidden rounded-[1.4rem] bg-[#111016] text-white transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-38px_rgba(17,16,22,0.6)] sm:min-h-[27rem]"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 photo-scrim-bottom" />
              <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-5">
                <span className="rounded-full bg-white/12 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.18em] text-white backdrop-blur">
                  {campus.key} campus
                </span>
                {campus.key === "GK" ? (
                  <span className="rounded-full bg-[#e91e8c] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.16em] text-white">
                    DCG here
                  </span>
                ) : null}
              </div>
              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
                <h3 className="display text-3xl sm:text-4xl">{campus.name}</h3>
                <p className="mt-2 max-w-md text-xs leading-5 text-white/75 sm:text-sm">
                  {campus.key === "GK"
                    ? "Gidan Kwano gathers for worship, Bible study and discipleship groups."
                    : "Bosso is a full campus expression of the fellowship, with its own house and leadership."}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold text-white/65">
                  <span>Chapel of Grace, FUT Minna</span>
                  <span className="ml-auto flex items-center gap-2 text-[#ff9bce]">
                    Explore {campus.key} <span aria-hidden className="transition group-hover:translate-x-1">→</span>
                  </span>
                </div>
              </div>
            </Link>
            </PublicReveal>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5">
        {ordered.map((campus) => (
          <a
            key={`${campus.id}-directions`}
            href={MAPS[campus.key]}
            target="_blank"
            rel="noreferrer noopener"
            className="text-sm font-bold text-[#111016] hover:text-[#c2186f]"
          >
            Directions to {campus.key} ↗
          </a>
        ))}
      </div>
    </Section>
  );
}
