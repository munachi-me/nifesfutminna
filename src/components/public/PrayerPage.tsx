import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { PrayerRequestForm } from "@/components/public/PrayerRequestForm";
import { PHOTOS } from "@/content/media";
import { findCampusRowsAcross } from "@/lib/db/cross-campus";

const STEPS = [
  {
    title: "Private by default",
    body: "Only the authorised prayer team at your campus can read your request.",
  },
  {
    title: "Routed to your campus",
    body: "Choose GK or Bosso so the right prayer team receives it.",
  },
  {
    title: "Follow-up only if needed",
    body: "Your phone number is used only for this request. Email is optional.",
  },
] as const;

export async function PrayerPage() {
  const campuses = await findCampusRowsAcross((db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } }));
  const photo = PHOTOS.find((item) => item.key === "social-prayer") ?? PHOTOS.find((item) => item.key === "website-prayer")!;

  return (
    <>
      <PageHero
        back={<PublicBackLink fallback="/" label="Home" tone="overlay" />}
        eyebrow="Prayer"
        title="We stand with you."
        intro="A private place to bring your request before God. No account is required."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 28%"
      />

      <section className="py-10 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
          <div className="space-y-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="flex gap-3 rounded-2xl border border-[#111016]/12 bg-[#faf7f0] p-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#f7dce9] text-[11px] font-extrabold text-[#a3145c]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="text-sm font-bold text-[#111016]">{step.title}</p>
                  <p className="mt-1 text-xs leading-5 text-[#5c5661]">{step.body}</p>
                </div>
              </div>
            ))}

            <div className="rounded-2xl bg-[#111016] p-5 text-white">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#ff9bce]">Weekly prayer meeting</p>
              <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em]">Tuesday · 7:00 PM</p>
              <p className="mt-1 text-xs leading-5 text-white/65">Chapel of Grace, GK and Bosso campuses.</p>
            </div>

            <p className="px-1 text-xs leading-6 text-[#6c6570]">
              Prayer requests are sensitive. Do not include emergency or urgent medical information; contact the appropriate emergency service instead.
            </p>
            <Link href="/contact" className="inline-flex px-1 text-sm font-bold text-[#c2186f] hover:text-[#111016]">
              Need to speak with someone? Contact the fellowship →
            </Link>
          </div>

          <PrayerRequestForm campuses={campuses.map((campus) => ({ key: campus.key, name: campus.name }))} />
        </Container>
      </section>
    </>
  );
}
