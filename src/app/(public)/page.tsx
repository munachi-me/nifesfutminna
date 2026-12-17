import { Suspense } from "react";
import { CampusesSection } from "@/components/public/CampusesSection";
import { HomeHero } from "@/components/public/HomeHero";
import { HomeIntro } from "@/components/public/HomeIntro";
import { HomeJoin } from "@/components/public/HomeJoin";
import { HomePrayer } from "@/components/public/HomePrayer";
import { HomeRhythm } from "@/components/public/HomeRhythm";
import { HomeSocial } from "@/components/public/HomeSocial";
import { HomeStory } from "@/components/public/HomeStory";
import { ProgramMarquee } from "@/components/public/ProgramMarquee";
import { PublicCampusesSectionSkeleton, PublicUpdatesSkeleton } from "@/components/public/PublicSkeletons";
import { UpdatesSection } from "@/components/public/UpdatesSection";
import { findManyAcross } from "@/lib/db/cross-campus";

export const dynamic = "force-dynamic";

async function HomeCampuses() {
  const campuses = await findManyAcross(
    (db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } }),
    { dedupeBy: (campus) => campus.key, sort: (a, b) => a.sortOrder - b.sortOrder },
  );
  return <CampusesSection campuses={campuses} />;
}

async function HomeUpdates() {
  const now = new Date();
  const [announcements, programs] = await Promise.all([
    findManyAcross(
      (db) => db.announcement.findMany({
        where: {
          audience: "PUBLIC",
          status: "PUBLISHED",
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        include: { campus: true },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 3,
      }),
      {
        sort: (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt.getTime() - a.createdAt.getTime(),
        take: 3,
      },
    ),
    findManyAcross(
      (db) => db.program.findMany({
        where: { visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: now } },
        include: { campus: true, unit: true, family: { include: { identity: true } } },
        orderBy: { startsAt: "asc" },
        take: 3,
      }),
      { sort: (a, b) => a.startsAt.getTime() - b.startsAt.getTime(), take: 3 },
    ),
  ]);
  return <UpdatesSection announcements={announcements} programs={programs} />;
}

export default function Home() {
  return (
    <>
      <HomeHero />
      <HomeIntro />
      <Suspense fallback={<PublicCampusesSectionSkeleton />}>
        <HomeCampuses />
      </Suspense>
      <HomeStory />
      <HomeRhythm />
      <ProgramMarquee />
      <Suspense fallback={<PublicUpdatesSkeleton />}>
        <HomeUpdates />
      </Suspense>
      <HomePrayer />
      <HomeSocial />
      <HomeJoin />
    </>
  );
}
