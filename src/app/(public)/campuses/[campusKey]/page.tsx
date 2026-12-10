import { richTextToPlainText } from "@/lib/content/rich-text";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/public/Container";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PublicProgramCard } from "@/components/public/PublicProgramCard";
import { WeeklySchedule } from "@/components/public/WeeklySchedule";
import { CAMPUS_PHOTOS } from "@/content/media";
import { ProfileCard } from "@/components/members/ProfileCard";
import { getCampusPrisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { phoneHref } from "@/modules/leadership/leadership.rules";
import { getPublicPresidentContacts } from "@/modules/leadership/leadership.service";
import { getPublicCampusCouncil } from "@/modules/leadership/public-council.service";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const MAPS = {
  GK: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Gidan+Kwano",
  BOSSO: "https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Bosso",
} as const;

export async function generateMetadata({ params }: { params: Promise<{ campusKey: string }> }) {
  const { campusKey } = await params;
  const key = normalizeCampusKey(campusKey);
  if (!key) return {};
  const campus = await getCampusPrisma(key).campus.findUnique({ where: { key } });
  if (!campus) return {};
  return pageMetadata({
    title: campus.name,
    description: `NIFES FUTMinna at ${campus.name}: fellowship, units, families and campus leadership.`,
    path: `/campuses/${campus.key.toLowerCase()}`,
  });
}

export default async function CampusPage({ params }: { params: Promise<{ campusKey: string }> }) {
  const { campusKey } = await params;
  const key = normalizeCampusKey(campusKey);
  if (!key) notFound();
  const db = getCampusPrisma(key);
  const campus = await db.campus.findUnique({
    where: { key },
    include: {
      units: {
        orderBy: { name: "asc" },
        include: {
          memberships: {
            where: { role: "HEAD", status: "ACTIVE" },
            select: { user: { select: { id: true, name: true, phone: true } } },
          },
        },
      },
    },
  });
  if (!campus) notFound();

  const now = new Date();
  const [contacts, programs, announcements, council] = await Promise.all([
    getPublicPresidentContacts([campus.id], db),
    db.program.findMany({
      where: {
        campusId: campus.id,
        visibility: "PUBLIC",
        status: { in: ["SCHEDULED", "ONGOING"] },
        startsAt: { gte: now },
      },
      include: {
        campus: true,
        unit: true,
        family: { include: { identity: true } },
        dcgGroup: true,
        files: { where: { visibility: "PUBLIC" }, select: { id: true, mimeType: true, originalName: true, sizeBytes: true } },
      },
      orderBy: { startsAt: "asc" },
      take: 6,
    }),
    db.announcement.findMany({
      where: {
        campusId: campus.id,
        audience: "PUBLIC",
        status: "PUBLISHED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: { campus: true },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
    getPublicCampusCouncil(campus.id, db),
  ]);
  const contact = contacts[0];
  const photo = campus.key === "GK" ? CAMPUS_PHOTOS.GK : CAMPUS_PHOTOS.BOSSO;
  const map = MAPS[campus.key as keyof typeof MAPS];

  return (
    <>
      <PageHero
        back={<PublicBackLink fallback="/campuses" label="All campuses" tone="overlay" />}
        eyebrow={`${campus.key} campus`}
        title={campus.name}
        intro={
          campus.key === "GK"
            ? "Worship, Bible study, discipleship groups and campus leadership gather here."
            : "A full campus expression of NIFES FUTMinna, with its own house, leadership, units and families."
        }
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 35%"
      />

      <section className="border-b border-[#111016]/15 bg-[#faf7f0]">
        <Container className="grid gap-6 py-6 sm:grid-cols-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#6c6570]">Find us</p>
            <a href={map} target="_blank" rel="noreferrer noopener" className="mt-1 block text-sm font-bold text-[#111016] hover:text-[#c2186f]">
              Chapel of Grace, FUT Minna — {campus.key === "GK" ? "Gidan Kwano" : "Bosso"} Campus ↗
            </a>
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#6c6570]">Campus President</p>
            {contact ? (
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-sm font-bold text-[#111016]">{contact.name}</span>
                <a href={phoneHref(contact.phone)} className="text-sm font-semibold text-[#c2186f] hover:underline">
                  {contact.phone}
                </a>
              </div>
            ) : (
              <p className="mt-1 text-sm text-[#5c5661]">
                Contact this campus through our{" "}
                <Link href="/contact" className="font-semibold text-[#c2186f] hover:underline">
                  official channels
                </Link>
                .
              </p>
            )}
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#6c6570]">Discipleship groups</p>
            <p className="mt-1 text-sm font-bold text-[#111016]">{campus.key === "GK" ? "DCG operates here" : "Not currently at this campus"}</p>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-14">
          <div>
            <p className="eyebrow">Life here</p>
            <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">A campus you can belong to.</h2>
          </div>
          <div>
            <p className="max-w-2xl text-sm leading-6 text-[#4d4852]">
              {campus.name} is a student-led community with its own leadership, forum families and units. The
              fellowship is campus-specific, but the welcome is the same: come as you are.
            </p>
          </div>
        </Container>
      </section>

      <section className="border-t border-[#111016]/15 py-12 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-14">
          <div>
            <p className="eyebrow">Weekly rhythm</p>
            <h2 className="display-tight mt-3 text-2xl text-[#111016] sm:text-3xl">When we gather.</h2>
            <p className="mt-3 max-w-sm text-xs leading-5 text-[#5c5661]">
              Sunday, Tuesday and Thursday are our regular times together at {campus.key}.
            </p>
          </div>
          <WeeklySchedule compact />
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#ece4d6] py-12 sm:py-16">
        <Container>
          <p className="eyebrow">Serving together</p>
          <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Units at {campus.key}.</h2>
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {campus.units.map((unit) => (
              <div key={unit.id} className="rounded-xl border border-[#111016]/15 bg-[#faf7f0] px-4 py-3 last:col-span-2 sm:last:col-span-1">
                <p className="font-display text-base font-extrabold tracking-[-0.03em] text-[#111016]">{unit.name}</p>
                <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#c2186f]">{unit.headDesignation}</p>
                {unit.memberships.map((membership) => (
                  <p key={membership.user.id} className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs font-semibold text-[#111016]">
                    <span>{membership.user.name}</span>
                    {membership.user.phone ? (
                      <a href={phoneHref(membership.user.phone)} className="font-semibold text-[#c2186f] hover:underline">{membership.user.phone}</a>
                    ) : (
                      <span className="font-medium text-[#6c6570]">Phone not provided</span>
                    )}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Campus council</p>
              <h2 className="display-tight mt-3 text-2xl text-[#111016] sm:text-3xl">The people serving.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#5c5661]">
              The Main House Executive Council for {campus.name}.
            </p>
          </div>
          {!council || council.members.length === 0 ? (
            <EmptyState
              compact
              title="Council details will be shared soon."
              message="Check back for the people serving this campus."
            />
          ) : (
            <>
              <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-[#111016]/15 pt-5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                {council.members.map((member) => (
                  <ProfileCard
                    key={member.userId}
                    tone="public"
                    compact
                    showContact
                    showPhoneText={false}
                    imageFit="cover"
                    imagePosition="center 18%"
                    member={{
                      id: member.userId,
                      name: member.name,
                      photoUrl: member.photoUrl,
                      positions: member.positions,
                      campus: `${campus.key} Campus`,
                      department: member.department,
                      academicLevel: member.academicLevel,
                      phone: member.phone,
                      email: member.email,
                      personRowVariant: "leadership",
                    }}
                  />
                ))}
              </div>
              {council.vacantPositions.length > 0 ? (
                <p className="mt-5 text-xs leading-6 text-[#6c6570]">
                  Currently vacant: {council.vacantPositions.join(", ")}.
                </p>
              ) : null}
              <Link href={`/leadership?campus=${campus.key.toLowerCase()}`} className="mt-5 inline-flex text-sm font-bold text-[#c2186f] hover:text-[#111016]">
                See the full {campus.key} leadership page →
              </Link>
            </>
          )}
        </Container>
      </section>

      <section className="border-t border-[#111016]/15 py-10 sm:py-14">
        <Container>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Upcoming programs</p>
              <h2 className="display-tight mt-2 text-2xl text-[#111016] sm:text-3xl">What&apos;s next at {campus.key}.</h2>
            </div>
            <Link href="/programs" className="text-sm font-bold text-[#c2186f] hover:text-[#111016]">See all programs →</Link>
          </div>
          {programs.length === 0 ? (
            <div className="mt-8">
              <EmptyState
                compact
                title="No upcoming programs yet."
                message="Check back soon, or follow the fellowship's official channels for new dates."
              />
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {programs.map((program) => (
                <PublicProgramCard key={program.id} program={program} />
              ))}
            </div>
          )}
        </Container>
      </section>

      {announcements.length > 0 ? (
        <section className="border-t border-[#111016]/15 py-10 sm:py-14">
          <Container>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="eyebrow">Announcements</p>
                <h2 className="display-tight mt-2 text-2xl text-[#111016] sm:text-3xl">Campus updates.</h2>
              </div>
              <Link href="/announcements" className="text-sm font-bold text-[#c2186f] hover:text-[#111016]">All announcements →</Link>
            </div>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {announcements.map((announcement) => (
                <article key={announcement.id} className="rounded-xl border border-[#111016]/15 bg-[#faf7f0] p-4">
                  <h3 className="font-display text-base font-extrabold tracking-[-0.03em] text-[#111016]">{announcement.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#5c5661]">{richTextToPlainText(announcement.body, 200)}</p>
                </article>
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      <section className="pb-12 sm:pb-16">
        <Container className="flex flex-col gap-4 rounded-[1.3rem] bg-[#111016] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">New here?</p>
            <h2 className="display-tight mt-2 text-2xl sm:text-3xl">Start with a Sunday.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className="public-btn public-btn-light">Join the fellowship</Link>
            <Link href="/contact" className="public-btn public-btn-ghost">Ask a question</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
