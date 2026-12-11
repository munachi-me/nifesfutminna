/**
 * Duplicate-member audit (REPORT ONLY — never merges or deletes anything).
 *
 * Scans for records that may represent the same person under two identities:
 *   1. case-variant email collisions (same address differing only by case)
 *   2. identical matriculation numbers on different accounts
 *   3. identical phone numbers on different accounts
 *   4. identical name + campus + academic level (heuristic candidates)
 *
 * Ambiguous matches are listed for human review only. The application has no
 * automatic merge path; any merge must be performed deliberately with
 * reliable identity evidence.
 *
 * Usage:
 *   npx dotenv -e .env.local -- npx tsx scripts/audit-duplicates.ts
 *   npx dotenv -e .env.local -- npx tsx scripts/audit-duplicates.ts --strict  (exit 1 when findings exist)
 */
import { prisma } from "../src/lib/db/client";

interface Finding {
  kind: string;
  detail: string;
  users: { id: string; name: string; email: string; campus: string | null }[];
}

async function main() {
  const findings: Finding[] = [];

  const describe = (user: { id: string; name: string; email: string; campus: { key: string } | null }) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    campus: user.campus?.key ?? null,
  });

  // 1. Case-variant emails (normalized uniqueness violations).
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, campus: { select: { key: true } } },
    orderBy: { createdAt: "asc" },
  });
  const byLowerEmail = new Map<string, typeof users>();
  for (const user of users) {
    const key = user.email.trim().toLowerCase();
    byLowerEmail.set(key, [...(byLowerEmail.get(key) ?? []), user]);
  }
  for (const [normalized, group] of byLowerEmail) {
    if (group.length > 1) {
      findings.push({
        kind: "CASE_VARIANT_EMAIL",
        detail: normalized,
        users: group.map(describe),
      });
    }
  }

  // 2. Shared matriculation numbers.
  const matricGroups = await prisma.user.groupBy({
    by: ["matricNumber"],
    where: { matricNumber: { not: null } },
    _count: { _all: true },
    having: { matricNumber: { _count: { gt: 1 } } },
  });
  for (const group of matricGroups) {
    const rows = await prisma.user.findMany({
      where: { matricNumber: group.matricNumber },
      select: { id: true, name: true, email: true, campus: { select: { key: true } } },
    });
    findings.push({ kind: "SHARED_MATRIC_NUMBER", detail: group.matricNumber ?? "", users: rows.map(describe) });
  }

  // 3. Shared phone numbers (excluding blanks).
  const phoneGroups = await prisma.user.groupBy({
    by: ["phone"],
    where: { phone: { not: null } },
    _count: { _all: true },
    having: { phone: { _count: { gt: 1 } } },
  });
  for (const group of phoneGroups) {
    const rows = await prisma.user.findMany({
      where: { phone: group.phone },
      select: { id: true, name: true, email: true, campus: { select: { key: true } } },
    });
    findings.push({ kind: "SHARED_PHONE", detail: group.phone ?? "", users: rows.map(describe) });
  }

  // 4. Heuristic: same name + campus + academic level on separate accounts.
  const nameGroups = await prisma.user.groupBy({
    by: ["name", "campusId", "academicLevel"],
    where: { academicLevel: { not: null } },
    _count: { _all: true },
    having: { name: { _count: { gt: 1 } } },
  });
  for (const group of nameGroups) {
    const rows = await prisma.user.findMany({
      where: { name: group.name, campusId: group.campusId, academicLevel: group.academicLevel },
      select: { id: true, name: true, email: true, campus: { select: { key: true } } },
    });
    if (rows.length > 1) {
      findings.push({
        kind: "SAME_NAME_CAMPUS_LEVEL",
        detail: `${group.name} · ${rows[0]?.campus?.key ?? "?"} · ${group.academicLevel}`,
        users: rows.map(describe),
      });
    }
  }

  const totalUsers = users.length;
  console.log(`Duplicate-member audit — ${totalUsers} member records scanned.`);
  if (findings.length === 0) {
    console.log("No duplicate candidates found. Identity keys look clean.");
    return;
  }

  console.log(`\n${findings.length} candidate group(s) found — REVIEW ONLY, nothing was changed:\n`);
  for (const finding of findings) {
    console.log(`[${finding.kind}] ${finding.detail}`);
    for (const user of finding.users) {
      console.log(`   - ${user.id}  ${user.name}  <${user.email}>  campus=${user.campus ?? "-"}`);
    }
    console.log("");
  }
  console.log(
    "Next steps: confirm identity with reliable evidence (matric number, phone, documents), then merge manually. " +
      "Do not delete or merge ambiguous records automatically.",
  );

  if (process.argv.includes("--strict")) process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
