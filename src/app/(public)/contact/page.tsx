import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { SocialLinks } from "@/components/public/SocialLinks";
import { WeeklySchedule } from "@/components/public/WeeklySchedule";
import { findManyAcross } from "@/lib/db/cross-campus";
import { getCampusPrisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { phoneHref } from "@/modules/leadership/leadership.rules";
import { getPublicPresidentContacts } from "@/modules/leadership/leadership.service";
import { pageMetadata } from "@/lib/seo";
import { SITE, SOCIALS } from "@/content/site";
import { PHOTOS } from "@/content/media";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Contact",
  description:
    "Reach NIFES FUTMinna at Gidan Kwano or Bosso, follow the official channels or request a unit service.",
  path: "/contact",
});

const MAPS = {
  GK: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Gidan+Kwano",
  BOSSO: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Bosso",
} as const;

export default async function Contact() {
  const campuses = await findManyAcross(
    (db) => db.campus.findMany({ select: { id: true, key: true, name: true }, orderBy: { sortOrder: "asc" } }),
    { dedupeBy: (campus) => campus.key, sort: (a, b) => a.key.localeCompare(b.key) },
  );
  const contacts = (
    await Promise.all(
      campuses.map((campus) => {
        const key = normalizeCampusKey(campus.key);
        return key ? getPublicPresidentContacts([campus.id], getCampusPrisma(key)) : Promise.resolve([]);
      }),
    )
  ).flat();
  const contactByCampus = new Map(contacts.map((contact) => [contact.campusId, contact]));
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to us."
        intro="Questions, a first visit, or a request for a unit service? Start here."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 45%"
      />

      <section className="py-16 sm:py-24">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Campus contacts</p>
              <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl">Find your campus.</h2>
            </div>
            <p className="max-w-sm text-xs leading-5 text-[#6c6570]">
              For a first visit or a campus question, start with the campus President.
            </p>
          </div>

          <p className="mt-4 text-sm text-[#5c5661]">
            Every Main House executive phone number is published on the{" "}
            <Link href="/leadership" className="font-semibold text-[#c2186f] hover:underline">campus leadership page</Link>.
          </p>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {campuses.map((campus) => {
              const contact = contactByCampus.get(campus.id);
              const map = MAPS[campus.key as keyof typeof MAPS];
              return (
                <article key={campus.id} className="rounded-[1.5rem] border border-[#111016]/15 bg-[#faf7f0] p-6 sm:p-8">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#c2186f]">{campus.key} campus</p>
                      <h3 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em] text-[#111016]">{campus.name}</h3>
                    </div>
                    <a
                      href={map}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="rounded-full border border-[#111016]/20 px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#111016] transition hover:bg-[#111016] hover:text-white"
                    >
                      Map ↗
                    </a>
                  </div>

                  <p className="mt-5 text-sm leading-6 text-[#5c5661]">
                    Chapel of Grace, FUT Minna — {campus.key === "GK" ? "Gidan Kwano" : "Bosso"} Campus.
                  </p>

                  <div className="mt-6 border-t border-[#111016]/15 pt-5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#6c6570]">President</p>
                    {contact ? (
                      <div className="mt-2">
                        <p className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{contact.name}</p>
                        <a href={phoneHref(contact.phone)} className="public-link mt-1 inline-flex text-sm">
                          {contact.phone}
                        </a>
                      </div>
                    ) : (
                      <p className="mt-2 text-sm leading-6 text-[#5c5661]">
                        Contact this campus through our official social media channels.
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="border-t border-[#111016]/15 py-16 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow">Weekly rhythm</p>
            <h2 className="display-tight mt-4 text-3xl text-[#111016] sm:text-4xl">When we gather.</h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-[#5c5661]">
              Sunday, Tuesday and Thursday are our regular times together at both campuses.
            </p>
          </div>
          <WeeklySchedule compact />
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#ece4d6] py-16 sm:py-20">
        <Container className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="eyebrow">Official channels</p>
            <h2 className="display-tight mt-4 text-3xl text-[#111016] sm:text-4xl">Follow the fellowship.</h2>
            <a href={`mailto:${SITE.email}`} className="mt-4 inline-flex text-sm font-bold text-[#c2186f] hover:text-[#111016]">
              {SITE.email}
            </a>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
              {SOCIALS.map((social) => (
                <a key={social.key} href={social.href} target="_blank" rel="noreferrer noopener" className="text-sm font-bold text-[#111016] hover:text-[#c2186f]">
                  {social.label} ↗
                </a>
              ))}
            </div>
          </div>
          <SocialLinks tone="dark" />
        </Container>
      </section>

      <section className="py-16 sm:py-24">
        <Container className="grid gap-8 rounded-[1.5rem] bg-[#111016] p-7 text-white sm:p-10 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">External organisations</p>
            <h2 className="display-tight mt-3 text-3xl sm:text-4xl">Request a unit service.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/65">
              Media coverage, technical support or another approved unit service. No account required.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/services#request" className="public-btn public-btn-light">Start a request</Link>
            <Link href="/services" className="public-btn public-btn-ghost">See services</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
