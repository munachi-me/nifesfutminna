import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { BirthdayShareActions } from "@/components/birthdays/BirthdayShareActions";
import { SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";
import { birthdayFlyerFileName } from "@/modules/birthdays/birthday-flyer";
import { getPublicBirthdayFlyer } from "@/modules/birthdays/birthday-celebration.service";
import { isFlyerLive } from "@/modules/birthdays/birthday-flyer-retention";
import { formatBirthdayShort } from "@/modules/birthdays/birthday.rules";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Birthday flyer",
  description: "View and share an official NIFES FUTMinna birthday flyer.",
  path: "/birthdays",
});

export default async function PublicBirthdayFlyerPage({ params }: { params: Promise<{ occurrenceId: string }> }) {
  const { occurrenceId } = await params;
  const record = await getPublicBirthdayFlyer(occurrenceId);
  if (!record) notFound();

  const { occurrence, member, user } = record;
  const fileName = birthdayFlyerFileName(user.name, occurrence.occurrenceYear);
  const pngFileName = birthdayFlyerFileName(user.name, occurrence.occurrenceYear, "png");
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? SITE.url).replace(/\/$/, "");
  const shareUrl = `${base}/birthdays/${occurrence.id}`;
  const downloadUrl = `/api/birthdays/${occurrence.id}/flyer?download=1&format=jpg`;
  const pngDownloadUrl = `/api/birthdays/${occurrence.id}/flyer?download=1&format=png`;
  const flyerAvailable = isFlyerLive(occurrence);
  const meta = [member.campusKey, member.familyName, member.unitNames.join(", "), member.designation].filter(Boolean).join(" • ");

  return (
    <section className="py-8 sm:py-12" data-public-flyer>
      <Container className="max-w-5xl">
        <Link href="/birthdays" className="text-xs font-bold uppercase tracking-[0.12em] text-[#6c6570] transition hover:text-[#a47a18]">
          ← All birthdays
        </Link>
        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(18rem,0.9fr)] lg:items-start">
          <div className="overflow-hidden rounded-[1.5rem] border border-[#111016]/15 bg-[#06142e] p-3 shadow-[0_24px_70px_-35px_rgba(17,16,22,0.65)]">
            {flyerAvailable ? (
              <Image
                src={`/api/birthdays/${occurrence.id}/flyer`}
                alt={`Official NIFES FUTMinna birthday flyer for ${user.name}`}
                width={1080}
                height={1350}
                unoptimized
                className="mx-auto h-auto w-full rounded-xl object-contain"
              />
            ) : (
              <div className="grid min-h-[32rem] place-items-center px-6 text-center">
                <div>
                  <p className="font-display text-2xl font-extrabold text-white">Flyer temporarily unavailable.</p>
                  <p className="mt-2 text-sm leading-6 text-white/60">The birthday celebration is still live. Please check back shortly.</p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <p className="eyebrow">NIFES FUTMinna birthday</p>
              <h1 className="display-tight mt-2 text-3xl text-[#111016] sm:text-4xl">Happy Birthday, {user.name}!</h1>
              <p className="mt-2 text-sm leading-6 text-[#5c5661]">
                Celebrating {formatBirthdayShort({ day: occurrence.occurrenceDay, month: occurrence.occurrenceMonth })} with the fellowship.
              </p>
            </div>

            <div className="rounded-2xl border border-[#111016]/10 bg-[#fbf7ef] p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#6c6570]">Celebrant</p>
              <p className="mt-1 font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{user.name}</p>
              <p className="mt-1 text-xs leading-5 text-[#5c5661]">{meta || "NIFES FUTMinna member"}</p>
            </div>

            {flyerAvailable ? (
              <BirthdayShareActions
                name={user.name}
                year={occurrence.occurrenceYear}
                shareUrl={shareUrl}
                downloadUrl={downloadUrl}
                pngDownloadUrl={pngDownloadUrl}
                fileName={fileName}
                pngFileName={pngFileName}
              />
            ) : (
              <EmptyState
                title="Flyer is being prepared."
                message="The public birthday record is live, but the image is temporarily unavailable. Please try again shortly."
                compact
              />
            )}

            <p className="rounded-2xl border border-[#111016]/10 bg-white/60 px-4 py-3 text-xs leading-5 text-[#5c5661]">
              This page publishes only the celebrant&apos;s name, photograph, campus, forum and unit. Contact details, birth year and attendance are never included.
              Members can opt out from the public birthday page in their privacy settings.
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}
