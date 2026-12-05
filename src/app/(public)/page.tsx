import { ActivitiesSection } from "@/components/public/ActivitiesSection";
import { CampusesSection } from "@/components/public/CampusesSection";
import { HomeHero } from "@/components/public/HomeHero";
import { JoinSection, LifeSection, SocialSection } from "@/components/public/LifeSection";
import { ProgramsSection } from "@/components/public/ProgramsSection";
import { UpdatesSection } from "@/components/public/UpdatesSection";
import { ValuesSection, VisionSection } from "@/components/public/VisionSection";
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
      take: 4,
    }),
    prisma.campus.findMany({
      include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <>
      <HomeHero />
      <VisionSection />
      <ValuesSection />
      <ActivitiesSection />
      <ProgramsSection />
      <CampusesSection campuses={campuses} />
      <LifeSection />
      <UpdatesSection announcements={announcements} programs={programs} />
      <SocialSection />
      <JoinSection />
    </>
  );
}
