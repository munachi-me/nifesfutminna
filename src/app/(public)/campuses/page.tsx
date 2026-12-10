import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { CAMPUS_PHOTOS } from "@/content/media";
import { findManyAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Campuses",
  description: "NIFES FUTMinna at Gidan Kwano (GK) and Bosso: two campus communities within one fellowship.",
  path: "/campuses",
});

const MAPS = {
  GK: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Gidan+Kwano",
  BOSSO: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Bosso",
} as const;

export default async function Campuses() {
  const campuses = await findManyAcross(
    (db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } }),
    { dedupeBy: (campus) => campus.key, sort: (a, b) => a.sortOrder - b.sortOrder },
  );

  return (
    <>
      <PageHero
        eyebrow="Our campuses"
        title="Two campuses. One fellowship."
        intro="Gidan Kwano and Bosso share the same vision, but each has its own people, leadership and weekly rhythm."
        imageSrc={CAMPUS_PHOTOS.GK.src}
        imageAlt={CAMPUS_PHOTOS.GK.alt}
        imagePosition="center 35%"
      />

      <section className="py-12 sm:py-16">
        <Container className="space-y-10 sm:space-y-14">
          {campuses.map((campus, index) => {
            const photo = campus.key === "GK" ? CAMPUS_PHOTOS.GK : CAMPUS_PHOTOS.BOSSO;
            const map = MAPS[campus.key as keyof typeof MAPS];
            return (
              <article key={campus.id} className="grid items-center gap-6 lg:grid-cols-2 lg:gap-10">
                <div className={`relative aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-[#111016] ${index % 2 === 1 ? "lg:order-2" : ""}`}>
                  <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 50vw, 100vw" className="h-full w-full object-cover" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#c2186f]">{campus.key} campus</p>
                  <h2 className="display-tight mt-2 text-3xl text-[#111016] sm:text-4xl lg:text-[3.2rem]">{campus.name}</h2>
                  <p className="mt-4 max-w-lg text-sm leading-6 text-[#4d4852]">
                    {campus.key === "GK"
                      ? "Worship, Bible study, discipleship groups and campus leadership gather here."
                      : "A full campus expression of NIFES FUTMinna, with its own house, leadership, units and families."}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#111016]/15 pt-4 text-xs font-bold text-[#111016]">
                    <span>Chapel of Grace, FUT Minna</span>
                    {campus.key === "GK" ? <span className="text-[#c2186f]">DCG campus</span> : null}
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link href={`/campuses/${campus.key.toLowerCase()}`} className="public-btn public-btn-dark">
                      Explore {campus.key}
                    </Link>
                    <a href={map} target="_blank" rel="noreferrer noopener" className="public-btn public-btn-outline">
                      Open map ↗
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#ece4d6] py-10 sm:py-14">
        <Container className="grid gap-8 sm:grid-cols-3">
          <div>
            <p className="eyebrow">One vision</p>
            <h3 className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">Students reaching students.</h3>
          </div>
          <div>
            <p className="eyebrow">Local leadership</p>
            <h3 className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">A Main House Council on each campus.</h3>
          </div>
          <div>
            <p className="eyebrow">Shared life</p>
            <h3 className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">Public programs can reach both campuses.</h3>
          </div>
        </Container>
      </section>
    </>
  );
}
