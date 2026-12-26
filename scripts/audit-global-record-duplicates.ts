/**
 * Read-only duplicate audit for system-wide event and history records.
 *
 * This script never inserts, updates, deletes or merges anything. It looks for
 * evidence of the same logical event written more than once, using stable
 * identifiers rather than descriptions or names alone.
 *
 * Usage:
 *   npx dotenv -e .env.local -- npx tsx scripts/audit-global-record-duplicates.ts
 *   npx dotenv -e .env.local -- npx tsx scripts/audit-global-record-duplicates.ts --json
 *   npx dotenv -e .env.local -- npx tsx scripts/audit-global-record-duplicates.ts --strict
 */
import { prisma } from "../src/lib/db/client";

type Classification = "CONFIRMED" | "REVIEW";

interface DuplicateGroup {
  model: string;
  classification: Classification;
  reason: string;
  key: string;
  count: number;
  firstCreatedAt: string;
  lastCreatedAt: string;
  records: Array<Record<string, unknown>>;
}

type RawGroup = {
  key: string;
  count: number;
  ids: string[];
  firstCreatedAt: Date;
  lastCreatedAt: Date;
};

const groups: DuplicateGroup[] = [];

function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local = "", domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 1)}***@${domain}`;
}

function truncate(value: string | null | undefined, length = 120): string | null {
  if (!value) return value ?? null;
  return value.length > length ? `${value.slice(0, length)}…` : value;
}

async function hasColumn(table: string, column: string): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ exists: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ${table} AND column_name = ${column}
    ) AS "exists"
  `;
  return rows[0]?.exists === true;
}

async function addGroup(params: {
  model: string;
  classification: Classification;
  reason: string;
  group: RawGroup;
  records: Array<Record<string, unknown>>;
}) {
  groups.push({
    model: params.model,
    classification: params.classification,
    reason: params.reason,
    key: params.group.key,
    count: params.group.count,
    firstCreatedAt: params.group.firstCreatedAt.toISOString(),
    lastCreatedAt: params.group.lastCreatedAt.toISOString(),
    records: params.records,
  });
}

async function auditEmailDeliveries() {
  const confirmed = await prisma.$queryRaw<RawGroup[]>`
    SELECT "dedupeKey" AS key, COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
    FROM "EmailDeliveryRecord"
    WHERE "dedupeKey" IS NOT NULL
    GROUP BY "dedupeKey"
    HAVING COUNT(*) > 1
  `;
  for (const group of confirmed) {
    const rows = await prisma.emailDeliveryRecord.findMany({
      where: { id: { in: group.ids } },
      select: { id: true, toEmail: true, template: true, dedupeKey: true, status: true, entityType: true, entityId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    await addGroup({
      model: "EmailDeliveryRecord",
      classification: "CONFIRMED",
      reason: "The same unique dedupeKey appears on multiple delivery rows.",
      group,
      records: rows.map((row) => ({ ...row, toEmail: maskEmail(row.toEmail) })),
    });
  }

  const review = await prisma.$queryRaw<RawGroup[]>`
    SELECT "toEmail" || '|' || "template" || '|' || COALESCE("entityType", '') || '|' ||
           COALESCE("entityId", '') || '|' || to_char(date_trunc('minute', "createdAt"), 'YYYY-MM-DD"T"HH24:MI') AS key,
           COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
    FROM "EmailDeliveryRecord"
    WHERE "dedupeKey" IS NULL AND "entityId" IS NOT NULL
    GROUP BY key
    HAVING COUNT(*) > 1
  `;
  for (const group of review) {
    const rows = await prisma.emailDeliveryRecord.findMany({
      where: { id: { in: group.ids } },
      select: { id: true, toEmail: true, template: true, dedupeKey: true, status: true, entityType: true, entityId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    await addGroup({
      model: "EmailDeliveryRecord",
      classification: "REVIEW",
      reason: "Same recipient, template, entity and minute without a dedupeKey. Confirm whether these were separate sends.",
      group,
      records: rows.map((row) => ({ ...row, toEmail: maskEmail(row.toEmail) })),
    });
  }
}

async function auditNotifications() {
  const confirmed = await prisma.$queryRaw<RawGroup[]>`
    SELECT "dedupeKey" AS key, COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
    FROM "Notification"
    WHERE "dedupeKey" IS NOT NULL
    GROUP BY "dedupeKey"
    HAVING COUNT(*) > 1
  `;
  for (const group of confirmed) {
    const rows = await prisma.notification.findMany({
      where: { id: { in: group.ids } },
      select: { id: true, userId: true, title: true, category: true, dedupeKey: true, scopeCampusId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    const campusIds = rows.map((row) => row.scopeCampusId).filter((id): id is string => Boolean(id));
    const campuses = await prisma.campus.findMany({ where: { id: { in: campusIds } }, select: { id: true, key: true } });
    const campusMap = new Map(campuses.map((campus) => [campus.id, campus.key]));
    await addGroup({
      model: "Notification",
      classification: "CONFIRMED",
      reason: "The same unique dedupeKey appears on multiple notifications.",
      group,
      records: rows.map((row) => ({
        ...row,
        title: truncate(row.title),
        campusKey: row.scopeCampusId ? campusMap.get(row.scopeCampusId) ?? null : null,
      })),
    });
  }

  const review = await prisma.$queryRaw<RawGroup[]>`
    SELECT "userId" || '|' || "category" || '|' || md5("title") || '|' || md5("body") || '|' ||
           to_char(date_trunc('minute', "createdAt"), 'YYYY-MM-DD"T"HH24:MI') AS key,
           COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
    FROM "Notification"
    WHERE "dedupeKey" IS NULL
    GROUP BY key
    HAVING COUNT(*) > 1
  `;
  for (const group of review) {
    const rows = await prisma.notification.findMany({
      where: { id: { in: group.ids } },
      select: { id: true, userId: true, title: true, body: true, category: true, dedupeKey: true, scopeCampusId: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    const campusIds = rows.map((row) => row.scopeCampusId).filter((id): id is string => Boolean(id));
    const campuses = await prisma.campus.findMany({ where: { id: { in: campusIds } }, select: { id: true, key: true } });
    const campusMap = new Map(campuses.map((campus) => [campus.id, campus.key]));
    await addGroup({
      model: "Notification",
      classification: "REVIEW",
      reason: "Same recipient, category, title, body and minute without a dedupeKey. Confirm whether separate notifications were intended.",
      group,
      records: rows.map((row) => ({
        ...row,
        title: truncate(row.title),
        body: truncate(row.body),
        campusKey: row.scopeCampusId ? campusMap.get(row.scopeCampusId) ?? null : null,
      })),
    });
  }
}

async function auditAuditLogs() {
  if (await hasColumn("AuditLog", "idempotencyKey")) {
    const confirmed = await prisma.$queryRaw<RawGroup[]>`
      SELECT "idempotencyKey" AS key, COUNT(*)::int AS count, array_agg("id") AS ids,
             MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
      FROM "AuditLog"
      WHERE "idempotencyKey" IS NOT NULL
      GROUP BY "idempotencyKey"
      HAVING COUNT(*) > 1
    `;
    for (const group of confirmed) {
      const rows = await prisma.auditLog.findMany({
        where: { id: { in: group.ids } },
        select: { id: true, actorId: true, actorType: true, action: true, entityType: true, entityId: true, idempotencyKey: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      });
      await addGroup({
        model: "AuditLog",
        classification: "CONFIRMED",
        reason: "The same unique idempotencyKey appears on multiple audit rows.",
        group,
        records: rows,
      });
    }
  }

  const review = await prisma.$queryRaw<RawGroup[]>`
    SELECT COALESCE("actorId", 'SYSTEM') || '|' || "action" || '|' || "entityType" || '|' || "entityId" || '|' ||
           md5(COALESCE("before"::text, '')) || '|' || md5(COALESCE("after"::text, '')) || '|' ||
           COALESCE("reason", '') || '|' || to_char(date_trunc('minute', "createdAt"), 'YYYY-MM-DD"T"HH24:MI') AS key,
           COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
    FROM "AuditLog"
    GROUP BY key
    HAVING COUNT(*) > 1
  `;
  for (const group of review) {
    const rows = await prisma.auditLog.findMany({
      where: { id: { in: group.ids } },
      select: { id: true, actorId: true, actorType: true, action: true, entityType: true, entityId: true, reason: true, before: true, after: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    await addGroup({
      model: "AuditLog",
      classification: "REVIEW",
      reason: "Same actor, action, entity, before/after payload, reason and minute. Confirm whether the request was legitimately repeated.",
      group,
      records: rows.map((row) => ({ ...row, reason: truncate(row.reason) })),
    });
  }
}

async function auditAdminAlerts() {
  const review = await prisma.$queryRaw<RawGroup[]>`
    SELECT "category" || '|' || md5("message") || '|' ||
           to_char(date_trunc('minute', "createdAt"), 'YYYY-MM-DD"T"HH24:MI') AS key,
           COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("createdAt") AS "firstCreatedAt", MAX("createdAt") AS "lastCreatedAt"
    FROM "AdminAlert"
    GROUP BY key
    HAVING COUNT(*) > 1
  `;
  for (const group of review) {
    const rows = await prisma.adminAlert.findMany({
      where: { id: { in: group.ids } },
      select: { id: true, category: true, message: true, acknowledgedAt: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    await addGroup({
      model: "AdminAlert",
      classification: "REVIEW",
      reason: "Same category and message in the same minute. Repeated alert intake is likely but should be confirmed.",
      group,
      records: rows.map((row) => ({ ...row, message: truncate(row.message) })),
    });
  }
}

async function auditStorageSnapshots() {
  const review = await prisma.$queryRaw<RawGroup[]>`
    SELECT "provider" || '|' || to_char(date_trunc('minute', "capturedAt"), 'YYYY-MM-DD"T"HH24:MI') AS key,
           COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("capturedAt") AS "firstCreatedAt", MAX("capturedAt") AS "lastCreatedAt"
    FROM "StorageUsageSnapshot"
    GROUP BY key
    HAVING COUNT(*) > 1
  `;
  for (const group of review) {
    const rows = await prisma.storageUsageSnapshot.findMany({
      where: { id: { in: group.ids } },
      select: {
        id: true,
        provider: true,
        storageBytes: true,
        bandwidthBytes: true,
        transformations: true,
        creditsUsed: true,
        capturedAt: true,
      },
      orderBy: { capturedAt: "asc" },
    });
    await addGroup({
      model: "StorageUsageSnapshot",
      classification: "REVIEW",
      reason: "Multiple storage snapshots for one provider in the same minute. Confirm whether jobs overlapped.",
      group,
      records: rows,
    });
  }
}

async function auditBackupRuns() {
  const review = await prisma.$queryRaw<RawGroup[]>`
    SELECT "status" || '|' || to_char(date_trunc('minute', "startedAt"), 'YYYY-MM-DD"T"HH24:MI') AS key,
           COUNT(*)::int AS count, array_agg("id") AS ids,
           MIN("startedAt") AS "firstCreatedAt", MAX("startedAt") AS "lastCreatedAt"
    FROM "BackupRun"
    GROUP BY key
    HAVING COUNT(*) > 1
  `;
  for (const group of review) {
    const rows = await prisma.backupRun.findMany({
      where: { id: { in: group.ids } },
      orderBy: { startedAt: "asc" },
    });
    await addGroup({
      model: "BackupRun",
      classification: "REVIEW",
      reason: "Multiple backup runs with the same status started in the same minute. Confirm whether callbacks were repeated.",
      group,
      records: rows,
    });
  }
}

function printReport() {
  const confirmed = groups.filter((group) => group.classification === "CONFIRMED");
  const review = groups.filter((group) => group.classification === "REVIEW");
  console.log("Read-only global record duplicate audit");
  console.log(`Confirmed duplicate groups: ${confirmed.length}`);
  console.log(`Groups requiring manual review: ${review.length}`);
  console.log("No records were changed.\n");

  for (const group of groups) {
    console.log(`[${group.classification}] ${group.model} — ${group.count} rows`);
    console.log(`  key: ${group.key}`);
    console.log(`  reason: ${group.reason}`);
    console.log(`  range: ${group.firstCreatedAt} → ${group.lastCreatedAt}`);
    for (const record of group.records) {
      const summary = Object.entries(record)
        .filter(([name]) => ["id", "campusKey", "status", "action", "entityType", "entityId", "toEmail", "title", "category", "message"].includes(name))
        .map(([name, value]) => `${name}=${String(value)}`)
        .join(" ");
      console.log(`   - ${summary}`);
    }
    console.log("");
  }
}

async function main() {
  await auditEmailDeliveries();
  await auditNotifications();
  await auditAuditLogs();
  await auditAdminAlerts();
  await auditStorageSnapshots();
  await auditBackupRuns();

  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ generatedAt: new Date().toISOString(), readOnly: true, groups }, null, 2));
  } else {
    printReport();
  }

  if (process.argv.includes("--strict") && groups.some((group) => group.classification === "CONFIRMED")) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
