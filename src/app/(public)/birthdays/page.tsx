import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PublicBirthdayCard } from "@/components/birthdays/PublicBirthdayCard";
import { PHOTOS } from "@/content/media";
import { pageMetadata } from "@/lib/seo";
import { getPublicBirthdayView } from "@/modules/birthdays/birthday-celebration.service";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Birthdays",
  description: "Celebrate today's and upcoming birthdays across NIFES FUTMinna GK and Bosso campuses.",
  path: "/birthdays",
});

export default async function PublicBirthdaysPage() {
  const view = await getPublicBirthdayView();
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;

  return (
    <>
      <PageHero
        eyebrow="Birthdays"
        title="Celebrate the family."
        intro="Every birthday is a gift to the fellowship. Meet today's celebrants and see who is next across GK and Bosso campuses."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 42%"
      />

      <section className="py-10 sm:py-14">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Today</p>
              <h2 className="display-tight mt-2 text-3xl text-[#111016] sm:text-4xl">Happy birthday to you.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#5c5661]">
                NIFES birthday flyers are published automatically for eligible members. Open a card to view, download or share the official flyer.
              </p>
            </div>
            <span className="rounded-full border border-[#111016]/15 bg-white px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#5c5661]">
              {view.today.length} celebrating today
            </span>
          </div>

          {view.today.length === 0 ? (
            <EmptyState
              title="No birthdays today."
              message="The fellowship is still celebrating the people around us. Check back tomorrow, or see who is coming up next."
              action={<a href="#upcoming" className="public-link text-sm">See upcoming birthdays →</a>}
            />
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {view.today.map((celebrant) => (
                <PublicBirthdayCard key={celebrant.id} celebrant={celebrant} />
              ))}
            </div>
          )}

          {view.today.some((celebrant) => !celebrant.flyerAvailable) ? (
            <p className="mt-4 rounded-2xl border border-[#111016]/10 bg-white/60 px-4 py-3 text-xs leading-5 text-[#5c5661]">
              A birthday flyer is temporarily unavailable while it is being prepared. The celebrant still appears here because birthday publication is automatic.
            </p>
          ) : null}
        </Container>
      </section>

      <section id="upcoming" className="border-t border-[#111016]/15 bg-[#ece4d6] py-10 sm:py-14">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Coming up</p>
              <h2 className="display-tight mt-2 text-3xl text-[#111016] sm:text-4xl">The next celebrations.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#5c5661]">
                Birthdays in the next 45 days. Birth years are never shown.
              </p>
            </div>
            <Link href="/login" className="public-btn public-btn-dark">Member portal</Link>
          </div>

          {view.upcoming.length === 0 ? (
            <EmptyState title="No upcoming birthdays." message="There are no published birthdays in the next 45 days yet." />
          ) : (
            <div className="mt-6 space-y-8">
              {view.upcoming.map((group) => (
                <section key={group.date} aria-labelledby={`birthday-${group.date}`}>
                  <div className="mb-3 flex items-center gap-3">
                    <h3 id={`birthday-${group.date}`} className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">
                      {group.label}
                    </h3>
                    <span className="h-px flex-1 bg-[#111016]/15" aria-hidden />
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6c6570]">
                      {group.members.length} {group.members.length === 1 ? "birthday" : "birthdays"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                    {group.members.map((celebrant) => (
                      <PublicBirthdayCard key={`${group.date}-${celebrant.id}`} celebrant={celebrant} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="py-10 sm:py-12">
        <Container>
          <div className="rounded-[1.5rem] border border-[#111016]/10 bg-[#fbf7ef] p-5 sm:p-6">
            <p className="eyebrow">Privacy</p>
            <h2 className="mt-2 font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">Your birthday, your choice.</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[#5c5661]">
              Birthday flyers use your name, photograph, campus, forum and unit. Contact details, birth year and attendance are never published.
              Members can opt out from the public birthday page in their privacy settings. Read the{" "}
              <Link href="/privacy#birthdays-and-public-flyers" className="public-link">privacy notice</Link>.
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
