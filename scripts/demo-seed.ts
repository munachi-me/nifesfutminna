/**
 * Local demo data for design review: loginable members across both campuses,
 * organisational memberships, programmes, announcements and notifications.
 * Idempotent: skips when demo accounts already exist. Never runs in CI.
 */
import { prisma } from "../src/lib/db/client";
import { auth } from "../src/lib/auth/auth";

const PASSWORD = "DemoPassw0rd!";
const suffix = "demo";

const FIRST = [
  "Ada", "Chinedu", "Amina", "Tunde", "Grace", "Emeka", "Zainab", "Ifeanyi",
  "Blessing", "Yusuf", "Ngozi", "Kelechi", "Halima", "Segun", "Chiamaka", "Musa",
  "Ruth", "Obinna", "Fatima", "Daniel", "Ifeoma", "Samuel", "Hauwa", "Peter",
];
const LAST = [
  "Okafor", "Bello", "Adeyemi", "Nwosu", "Ibrahim", "Eze", "Olawale", "Uche",
  "Musa", "Danjuma", "Obi", "Balogun", "Suleiman", "Afolabi", "Onyeka", "Lawal",
];
const DEPARTMENTS = ["Computer Science", "Electrical Engineering", "Architecture", "Microbiology", "Business Administration", "Mathematics"];

/**
 * Portal layout gates on a profile photo record. Give every demo member a
 * stored-file row; the photo endpoint cannot reach the CDN from the sandbox,
 * so avatars degrade to initials via ProfileImage's error fallback.
 */
async function ensureProfilePhotos() {
  const demoMembers = await prisma.user.findMany({
    where: { email: { endsWith: `@${suffix}.test` } },
    select: { id: true, photoFileId: true, name: true },
  });
  if (demoMembers.length === 0 || demoMembers.every((member) => member.photoFileId)) return;
  for (const member of demoMembers.filter((row) => !row.photoFileId)) {
    const file = await prisma.storedFile.create({
      data: {
        ownerId: member.id,
        originalName: "avatar.png",
        mimeType: "image/png",
        sizeBytes: 1024,
        storageProvider: "cloudinary",
        storageKey: `nifes/demo/avatar-${member.id}`,
        visibility: "PRIVATE",
        category: "PROFILE_PHOTO",
      },
    });
    await prisma.user.update({ where: { id: member.id }, data: { photoFileId: file.id } });
  }
}

/** Previous-event attendance so KPIs and history pages are not empty. */
async function ensureAttendanceHistory(actorId: string) {
  const [gk] = await Promise.all([prisma.campus.findUniqueOrThrow({ where: { key: "GK" } })]);
  const pastStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const pastEnd = new Date(pastStart.getTime() + 4 * 60 * 60 * 1000);

  let pastProgram = await prisma.program.findFirst({ where: { title: "All-Night Prayer" } });
  if (!pastProgram) {
    pastProgram = await prisma.program.create({
      data: {
        title: "All-Night Prayer",
        description: "Previous term prayer night.",
        scope: "BOTH_CAMPUSES",
        visibility: "MEMBERS",
        status: "COMPLETED",
        startsAt: pastStart,
        endsAt: pastEnd,
        attendanceEnabled: true,
        createdById: actorId,
        sessions: {
          create: [{ campusId: gk.id, title: "GK session", startsAt: pastStart, endsAt: pastEnd, attendanceEnabled: true }],
        },
      },
    });
  }

  let pastSession = await prisma.attendanceSession.findFirst({ where: { programId: pastProgram.id } });
  if (!pastSession) {
    pastSession = await prisma.attendanceSession.create({
      data: {
        programId: pastProgram.id,
        campusId: gk.id,
        title: "All-Night Prayer",
        status: "CLOSED",
        windowStart: pastStart,
        windowEnd: pastEnd,
        closedAt: pastEnd,
      },
    });
  }

  const demoMembers = await prisma.user.findMany({
    where: { email: { endsWith: `@${suffix}.test` } },
    select: { id: true },
  });
  await prisma.attendanceRecord.createMany({
    data: demoMembers
      .filter((_, index) => index % 4 !== 3)
      .map((member) => ({
        sessionId: pastSession!.id,
        userId: member.id,
        markedById: actorId,
        markedVia: "MANUAL",
      })),
    skipDuplicates: true,
  });
}

async function main() {
  const [gk, bosso] = await Promise.all([
    prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
    prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
  ]);
  const existing = await prisma.user.findUnique({ where: { email: `ada.okafor@${suffix}.test` } });
  if (existing) {
    await ensureAttendanceHistory(existing.id);
    await ensureProfilePhotos();
    console.log("demo data already present");
    return;
  }

  const units = await prisma.unit.findMany({ where: { isActive: true }, include: { campus: true } });
  const families = await prisma.campusFamily.findMany({ where: { isActive: true }, include: { campus: true, identity: true } });
  const memberRole = await prisma.role.findUniqueOrThrow({ where: { key: "MEMBER" } });
  const agsRole = await prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_AGS" } });
  const presidentRole = await prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_PRESIDENT" } });

  const created: { id: string; name: string; campusId: string; gender: "MALE" | "FEMALE" }[] = [];

  for (let index = 0; index < 24; index++) {
    const first = FIRST[index]!;
    const last = LAST[index % LAST.length]!;
    const name = `${first} ${last}`;
    const email = `${first.toLowerCase()}.${last.toLowerCase()}@${suffix}.test`;
    const username = `${first.toLowerCase()}${index}`;
    const campus = index % 3 === 0 ? bosso : gk;
    const gender = index % 2 === 0 ? "MALE" : "FEMALE";
    const level = ["100", "200", "300", "400"][index % 4]!;

    const result = await auth.api.signUpEmail({
      body: {
        name,
        email,
        username,
        usernameNormalized: username,
        password: PASSWORD,
        phone: `080${String(10000000 + index)}`,
        gender,
        campusId: campus.id,
        academicLevel: level,
        department: DEPARTMENTS[index % DEPARTMENTS.length]!,
        location: index % 2 === 0 ? "Gidan Kwano" : "Bosso",
        birthdayDay: (index % 27) + 1,
        birthdayMonth: (index % 12) + 1,
      },
      headers: new Headers(),
    });
    const userId = result.user?.id;
    if (!userId) throw new Error(`signUpEmail failed for ${email}`);

    await prisma.user.update({
      where: { id: userId },
      data: {
        emailVerified: true,
        status: "ACTIVE",
        onboardingCompletedAt: new Date(),
        matricNumber: `DEMO/${2024}${String(index + 1).padStart(3, "0")}`,
      },
    });
    await prisma.roleAssignment.upsert({
      where: { id: `member-${userId}` },
      update: {},
      create: { id: `member-${userId}`, userId, roleId: memberRole.id, scopeType: "CAMPUS", campusId: campus.id },
    });

    const unit = units.filter((row) => row.campusId === campus.id)[index % Math.max(1, units.filter((row) => row.campusId === campus.id).length)];
    if (unit) {
      await prisma.unitMembership.create({
        data: { unitId: unit.id, userId, status: "ACTIVE", role: "MEMBER", positionTitle: index % 5 === 0 ? "Choir" : null },
      });
    }
    const family = families.filter((row) => row.campusId === campus.id)[index % Math.max(1, families.filter((row) => row.campusId === campus.id).length)];
    if (family) {
      await prisma.familyMembership.create({
        data: { familyId: family.id, userId, status: "ACTIVE", role: "MEMBER" },
      });
    }

    created.push({ id: userId, name, campusId: campus.id, gender });
  }

  // Demo administrators: a GK campus admin and a BOSSO campus admin.
  const [adminGk, adminBosso] = [created[0]!, created[1]!];
  await prisma.roleAssignment.create({
    data: { userId: adminGk.id, roleId: agsRole.id, scopeType: "CAMPUS", campusId: gk.id },
  });
  await prisma.roleAssignment.create({
    data: { userId: adminBosso.id, roleId: presidentRole.id, scopeType: "CAMPUS", campusId: bosso.id },
  });

  // A programme with one session per campus, plus announcements and notices.
  const startsAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const program = await prisma.program.create({
    data: {
      title: "Midweek Teaching",
      description: "A joint teaching session for both campuses.",
      scope: "BOTH_CAMPUSES",
      visibility: "MEMBERS",
      status: "SCHEDULED",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000),
      venue: "Main Auditorium",
      attendanceEnabled: true,
      createdById: adminGk.id,
      sessions: {
        create: [
          { campusId: gk.id, title: "GK session", startsAt, endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000), venue: "GK Auditorium", attendanceEnabled: true },
          { campusId: bosso.id, title: "Bosso session", startsAt, endsAt: new Date(startsAt.getTime() + 2 * 60 * 60 * 1000), venue: "Bosso Hall", attendanceEnabled: true },
        ],
      },
    },
  });

  await prisma.announcement.create({
    data: {
      title: "Welcome to the new member portal",
      body: "The redesigned member portal is live. Explore your profile, programmes and notifications.",
      audience: "ALL_MEMBERS",
      status: "PUBLISHED",
      isPinned: true,
      createdById: adminGk.id,
    },
  });

  await prisma.notification.createMany({
    data: created.slice(0, 8).map((member, index) => ({
      userId: member.id,
      title: index % 2 === 0 ? "Programme reminder" : "Announcement published",
      body: index % 2 === 0 ? "Midweek Teaching starts in three days." : "A new announcement was published for your campus.",
      category: index % 2 === 0 ? "PROGRAM" : "ANNOUNCEMENT",
      recipientContext: "MEMBER",
      readAt: index % 3 === 0 ? new Date() : null,
    })),
  });

  await ensureAttendanceHistory(adminGk.id);
  await ensureProfilePhotos();

  console.log(`demo data ready: ${created.length} members, program ${program.id}, admin ${adminGk.name} / ${adminBosso.name}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
