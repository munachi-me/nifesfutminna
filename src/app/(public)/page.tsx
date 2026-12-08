import { CampusesSection } from "@/components/public/CampusesSection";
import { HomeHero } from "@/components/public/HomeHero";
import { HomeIntro } from "@/components/public/HomeIntro";
import { HomeJoin } from "@/components/public/HomeJoin";
import { HomeRhythm } from "@/components/public/HomeRhythm";
import { HomeSocial } from "@/components/public/HomeSocial";
import { HomeStory } from "@/components/public/HomeStory";
import { ProgramMarquee } from "@/components/public/ProgramMarquee";
import { UpdatesSection } from "@/components/public/UpdatesSection";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const [announcements, programs, campuses] = await Promise.all([
    prisma.announcement.findMany({
      where: {
        audience: "PUBLIC",
        status: "PUBLISHED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: { campus: true },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
    prisma.program.findMany({
      where: { visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: now } },
      include: { campus: true, unit: true, family: { include: { identity: true } } },
      orderBy: { startsAt: "asc" },
      take: 3,
    }),
    prisma.campus.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return (
    <>
      <HomeHero />
      <HomeIntro />
      <CampusesSection campuses={campuses} />
      <HomeStory />
      <HomeRhythm />
      <ProgramMarquee />
      <UpdatesSection announcements={announcements} programs={programs} />
      <HomeSocial />
      <HomeJoin />
    </>
  );
}
