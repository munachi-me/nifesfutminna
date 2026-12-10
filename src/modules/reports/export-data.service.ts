import { allCampusPrismas, prisma } from "@/lib/db/client";
import { campusOwners } from "@/lib/db/campus-owner";
import {
  can,
  canReadMember,
  campusIdsFor,
  familyIdsFor,
  hasPermissionAssignment,
  unitIdsFor,
  type Actor,
} from "@/lib/rbac/authorize";
import { listMembers } from "@/modules/members/member.service";
import { listAnnouncementsForAdmin } from "@/modules/announcements/announcement.service";
import { listSessionsForActor } from "@/modules/attendance/attendance.service";
import { getAttendanceKpis, type AttendanceKpi } from "@/modules/attendance/attendance-kpi.service";

export const EXPORT_TYPES = [
  "members",
  "deleted-members",
  "attendance",
  "programs",
  "announcements",
  "audit",
  "emails",
  "files",
  "leadership",
  "services",
  "units",
  "families",
  "cleanup-jobs",
] as const;

export type ExportType = (typeof EXPORT_TYPES)[number];
export type ExportFormat = "csv" | "xlsx" | "pdf";

async function exportDatabases(actor: Actor, campusId?: string) {
  if (campusId) {
    if (!actor.isSuperAdmin && actor.campusId !== campusId && !actor.assignments.some((assignment) => assignment.campusId === campusId)) {
      throw new ExportError("FORBIDDEN");
    }
    const owner = (await campusOwners()).find((campus) => campus.campusId === campusId);
    return owner ? [owner.db] : [];
  }
  if (actor.isSuperAdmin) return allCampusPrismas().map(({ db }) => db);
  return [prisma];
}

export interface ExportFilters {
  from?: Date;
  to?: Date;
  q?: string;
  level?: string;
  campusId?: string;
  unitId?: string;
  familyId?: string;
  sessionId?: string;
  programId?: string;
  status?: string;
}

export interface ExportDataset {
  title: string;
  columns: string[];
  rows: (string | number | null)[][];
  summary: string[];
}

export const MAX_EXPORT_ROWS = 10_000;

export class ExportError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

function forbidden(): never {
  throw new ExportError("FORBIDDEN");
}

function dateFilter(field: string, filters: ExportFilters) {
  if (!filters.from && !filters.to) return {};
  return {
    [field]: {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    },
  };
}

function iso(value: Date | null | undefined): string {
  return value ? value.toISOString().replace("T", " ").slice(0, 16) : "";
}

export function sanitizeSpreadsheetValue(value: string): string {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

function scopedProgramWhere(actor: Actor) {
  if (can(actor, "programs:manage", {})) return {};
  const campusIds = campusIdsFor(actor, ["programs:manage"]);
  const unitIds = unitIdsFor(actor, ["programs:manage"]);
  const familyIds = familyIdsFor(actor, ["programs:manage"]);
  return {
    OR: [
      ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
      ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
      ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
    ],
  };
}

export async function buildDataset(actor: Actor, type: ExportType, filters: ExportFilters): Promise<ExportDataset> {
  switch (type) {
    case "deleted-members": {
      if (!can(actor, "system:manage", {})) forbidden();
      const users = await prisma.user.findMany({
        where: {
          anonymizedAt: { not: null },
          ...(filters.campusId ? { campusId: filters.campusId } : {}),
          ...(filters.from || filters.to ? dateFilter("anonymizedAt", filters) : {}),
          ...(filters.q ? { id: { contains: filters.q } } : {}),
        },
        include: { campus: true },
        orderBy: { anonymizedAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Deleted and anonymised accounts",
        columns: ["Reference", "Display label", "Campus", "Anonymised at", "Status"],
        rows: users.map((user) => [
          user.id,
          user.name,
          user.campus?.name ?? "",
          iso(user.anonymizedAt),
          user.status,
        ]),
        summary: [`${users.length} anonymised account(s). Personal identifiers are intentionally omitted.`],
      };
    }

    case "members": {
      if (
        !hasPermissionAssignment(actor, [
          "members:read",
          "members:read.contact",
          "members:read.brothers",
          "members:read.sisters",
        ])
      ) {
        forbidden();
      }
      const members = await listMembers(actor, {
        search: filters.q,
        campusId: filters.campusId,
        unitId: filters.unitId,
        familyId: filters.familyId,
        academicLevel: filters.level,
        take: MAX_EXPORT_ROWS,
      });
      const attendance = new Map<string, AttendanceKpi>();
      await Promise.all(allCampusPrismas().map(async ({ key, db }) => {
        const ids = members.filter((member) => member.campus?.key === key).map((member) => member.id);
        if (ids.length === 0) return;
        const kpis = await getAttendanceKpis(ids, {
          campusId: filters.campusId,
          unitId: filters.unitId,
          familyId: filters.familyId,
          from: filters.from,
          to: filters.to,
        }, db);
        for (const [id, kpi] of kpis) attendance.set(`${key}:${id}`, kpi);
      }));
      return {
        title: "Member directory",
        columns: ["Name", "Email", "Phone", "Campus", "Department", "Level", "Gender", "Status", "Units", "Family", "Attendance %", "Attended", "Eligible", "Joined"],
        rows: members.map((member) => {
          const contact = canReadMember(
            actor,
            {
              campusId: member.campusId,
              gender: member.gender,
              unitIds: member.unitMemberships.map((row) => row.unitId),
              familyIds: member.familyMemberships.map((row) => row.familyId),
            },
            can(actor, "members:read.contact", { campusId: member.campusId }),
          );
          return [
            member.name,
            contact ? member.email : "Restricted",
            contact ? (member.phone ?? "") : "Restricted",
            member.campus?.name ?? "",
            member.department ?? "",
            member.academicLevel ? `${member.academicLevel}L` : "",
            member.gender ?? "",
            member.status,
            member.unitMemberships.map((row) => row.unit.name).join(", "),
            member.familyMemberships.map((row) => row.family.identity.name).join(", "),
            attendance.get(`${member.campus?.key}:${member.id}`)?.percentage ?? "N/A",
            attendance.get(`${member.campus?.key}:${member.id}`)?.attended ?? 0,
            attendance.get(`${member.campus?.key}:${member.id}`)?.eligible ?? 0,
            iso(member.createdAt),
          ];
        }),
        summary: [`${members.length} active member(s) in the exporting administrator's scope.`],
      };
    }

    case "attendance": {
      if (!hasPermissionAssignment(actor, ["attendance:manage", "attendance:mark", "attendance:correct"])) forbidden();
      const sessions = await listSessionsForActor(actor);
      const selected = sessions.filter((session) => {
        if (filters.sessionId && session.id !== filters.sessionId) return false;
        if (filters.programId && session.programId !== filters.programId) return false;
        if (filters.from && session.windowStart < filters.from) return false;
        if (filters.to && session.windowStart > filters.to) return false;
        return true;
      });
      if ((filters.sessionId || filters.programId) && selected.length === 0) forbidden();
      const records = await prisma.attendanceRecord.findMany({
        where: {
          sessionId: { in: selected.length ? selected.map((session) => session.id) : ["none"] },
          ...(filters.from || filters.to ? dateFilter("createdAt", filters) : {}),
          ...(filters.q ? { user: { name: { contains: filters.q, mode: "insensitive" as const } } } : {}),
          ...(filters.status ? { status: filters.status as "PRESENT" | "ABSENT" | "EXCUSED" } : {}),
        },
        include: {
          user: { select: { name: true, email: true } },
          session: { include: { program: { select: { title: true, campusId: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Attendance report",
        columns: ["Member", "Email", "Program", "Session", "Status", "Method", "Recorded at", "Session status"],
        rows: records.map((record) => [
          record.user.name,
          can(actor, "members:read.contact", { campusId: record.session.program.campusId }) ? record.user.email : "",
          record.session.program.title,
          record.session.title ?? record.session.id,
          record.status,
          record.markedVia,
          iso(record.createdAt),
          record.session.status,
        ]),
        summary: [
          `${records.length} attendance record(s) across ${selected.length} session(s).`,
          "Contact details are included only where the exporter holds members:read.contact for the program campus.",
          `Present: ${records.filter((row) => row.status === "PRESENT").length}; excused: ${records.filter((row) => row.status === "EXCUSED").length}; absent: ${records.filter((row) => row.status === "ABSENT").length}.`,
        ],
      };
    }

    case "programs": {
      if (!hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) forbidden();
      const programs = await prisma.program.findMany({
        where: {
          AND: [
            scopedProgramWhere(actor),
            ...(filters.programId ? [{ id: filters.programId }] : []),
            ...(filters.campusId ? [{ campusId: filters.campusId }] : []),
            ...(filters.status ? [{ status: filters.status as never }] : []),
            ...(filters.from || filters.to ? [dateFilter("startsAt", filters)] : []),
            ...(filters.q ? [{ title: { contains: filters.q, mode: "insensitive" as const } }] : []),
          ],
        },
        include: {
          campus: true,
          unit: true,
          family: { include: { identity: true } },
          dcgGroup: true,
          announcement: true,
          _count: { select: { attendanceSessions: true, registrations: true } },
        },
        orderBy: { startsAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Programs report",
        columns: ["Title", "Scope", "Campus", "Unit", "Family", "DCG", "Status", "Starts", "Ends", "Venue", "Sessions", "Registrations", "Linked announcement"],
        rows: programs.map((program) => [
          program.title,
          program.scope,
          program.campus?.name ?? "",
          program.unit?.name ?? "",
          program.family?.identity.name ?? "",
          program.dcgGroup?.name ?? "",
          program.status,
          iso(program.startsAt),
          iso(program.endsAt),
          program.venue ?? "",
          program._count.attendanceSessions,
          program._count.registrations,
          program.announcement ? "Yes" : "No",
        ]),
        summary: [`${programs.length} program(s) in scope.`],
      };
    }

    case "announcements": {
      if (!hasPermissionAssignment(actor, ["announcements:manage"])) forbidden();
      const announcements = await listAnnouncementsForAdmin(actor);
      const filtered = announcements.filter((announcement) => {
        if (filters.q && !announcement.title.toLowerCase().includes(filters.q.toLowerCase())) return false;
        if (filters.status && announcement.status !== filters.status) return false;
        if (filters.from && announcement.createdAt < filters.from) return false;
        if (filters.to && announcement.createdAt > filters.to) return false;
        return true;
      });
      return {
        title: "Announcements report",
        columns: ["Title", "Audience", "Status", "Pinned", "Campus", "Unit", "Family", "DCG", "Created", "Expires", "Program-linked"],
        rows: filtered.map((announcement) => [
          announcement.title,
          announcement.audience,
          announcement.status,
          announcement.isPinned ? "Yes" : "No",
          announcement.campus?.name ?? "",
          announcement.unit?.name ?? "",
          announcement.family?.identity.name ?? "",
          announcement.dcgGroup?.name ?? "",
          iso(announcement.createdAt),
          iso(announcement.expiresAt),
          announcement.programId ? "Yes" : "No",
        ]),
        summary: [`${filtered.length} announcement(s) in scope.`],
      };
    }

    case "audit": {
      if (!can(actor, "audit:read", {}) && !can(actor, "system:manage", {})) forbidden();
      const entries = await prisma.auditLog.findMany({
        where: {
          ...(filters.from || filters.to ? dateFilter("createdAt", filters) : {}),
          ...(filters.q
            ? {
                OR: [
                  { action: { contains: filters.q, mode: "insensitive" as const } },
                  { entityType: { contains: filters.q, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Audit log",
        columns: ["Timestamp", "Action", "Entity", "Entity ID", "Actor", "Actor type", "Reason"],
        rows: entries.map((entry) => [
          iso(entry.createdAt),
          entry.action,
          entry.entityType,
          entry.entityId ?? "",
          entry.actor?.name ?? entry.actorLabel ?? "System",
          entry.actorType,
          entry.reason ?? "",
        ]),
        summary: [`${entries.length} audit event(s).`],
      };
    }

    case "emails": {
      if (!can(actor, "system:manage", {})) forbidden();
      const records = await prisma.emailDeliveryRecord.findMany({
        where: {
          ...(filters.from || filters.to ? dateFilter("createdAt", filters) : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.q
            ? {
                OR: [
                  { toEmail: { contains: filters.q, mode: "insensitive" as const } },
                  { subject: { contains: filters.q, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Email delivery records",
        columns: ["Queued", "Recipient", "Subject", "Template", "Category", "Status", "Attempts", "Accepted", "Last attempt", "Error"],
        rows: records.map((record) => [
          iso(record.queuedAt),
          record.toEmail,
          record.subject ?? "",
          record.template,
          record.category ?? "",
          record.status,
          record.attempts,
          iso(record.acceptedAt),
          iso(record.lastAttemptAt),
          record.error ?? "",
        ]),
        summary: [
          `${records.length} email record(s). "Sent" means accepted by the SMTP provider, not confirmed recipient delivery.`,
        ],
      };
    }

    case "files":
    case "cleanup-jobs": {
      if (type === "cleanup-jobs") {
        if (!can(actor, "system:manage", {})) forbidden();
        const jobs = await prisma.assetDeletionJob.findMany({
          where: {
            ...(filters.status ? { status: filters.status as never } : {}),
            ...(filters.from || filters.to ? dateFilter("requestedAt", filters) : {}),
          },
          orderBy: { requestedAt: "desc" },
          take: MAX_EXPORT_ROWS,
        });
        return {
          title: "Cloudinary deletion jobs",
          columns: ["Requested", "File", "Category", "Storage key", "Status", "Attempts", "Last error", "Completed"],
          rows: jobs.map((job) => [
            iso(job.requestedAt),
            job.originalName,
            job.category,
            job.storageKey,
            job.status,
            job.attempts,
            job.lastError ?? "",
            iso(job.completedAt),
          ]),
          summary: [`${jobs.length} cleanup job(s).`],
        };
      }
      if (!can(actor, "system:manage", {}) && !hasPermissionAssignment(actor, ["storage:manage", "files:manage"])) {
        forbidden();
      }
      const campusIds = campusIdsFor(actor, ["files:manage", "storage:manage"]);
      const unitIds = unitIdsFor(actor, ["files:manage", "storage:manage"]);
      const familyIds = familyIdsFor(actor, ["files:manage", "storage:manage"]);
      const unrestricted = can(actor, "system:manage", {}) || can(actor, "storage:manage", {});
      const files = await prisma.storedFile.findMany({
        where: {
          ...(unrestricted
            ? {}
            : {
                OR: [
                  { scopeCampusId: { in: campusIds.length ? campusIds : ["none"] } },
                  { scopeUnitId: { in: unitIds.length ? unitIds : ["none"] } },
                  { scopeFamilyId: { in: familyIds.length ? familyIds : ["none"] } },
                  { ownerId: actor.id },
                ],
              }),
          ...(filters.from || filters.to ? dateFilter("createdAt", filters) : {}),
          ...(filters.q
            ? {
                OR: [
                  { originalName: { contains: filters.q, mode: "insensitive" as const } },
                  { storageKey: { contains: filters.q, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        include: { owner: { select: { name: true } }, campus: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Stored files",
        columns: ["File", "Category", "Visibility", "MIME", "Size (bytes)", "Owner", "Campus", "Created", "Storage key"],
        rows: files.map((file) => [
          sanitizeSpreadsheetValue(file.originalName),
          file.category,
          file.visibility,
          file.mimeType,
          file.sizeBytes,
          file.owner?.name ?? "Unassigned",
          file.campus?.name ?? "",
          iso(file.createdAt),
          file.storageKey,
        ]),
        summary: [`${files.length} indexed file(s).`],
      };
    }

    case "leadership": {
      if (!hasPermissionAssignment(actor, ["leadership:manage"]) && !can(actor, "system:manage", {})) forbidden();
      const campusIds = campusIdsFor(actor, ["leadership:manage"]);
      const unrestricted = can(actor, "system:manage", {});
      const rows = (await Promise.all((await exportDatabases(actor, filters.campusId)).map((db) => db.leadershipAssignment.findMany({
        where: {
          ...(filters.campusId ? { position: { campusId: filters.campusId } } : unrestricted ? {} : { position: { campusId: { in: campusIds.length ? campusIds : ["none"] } } }),
        },
        include: {
          position: { include: { campus: true } },
          user: { select: { name: true, email: true } },
        },
        orderBy: { effectiveFrom: "desc" },
        take: MAX_EXPORT_ROWS,
      })))).flat().filter((row, index, all) => all.findIndex((candidate) => candidate.id === row.id && candidate.position.campusId === row.position.campusId) === index);
      return {
        title: "Leadership history",
        columns: ["Campus", "Position", "Member", "Email", "From", "Until", "Notes"],
        rows: rows.map((row) => [
          row.position.campus.name,
          row.position.title,
          row.user.name,
          row.user.email,
          iso(row.effectiveFrom),
          iso(row.effectiveUntil),
          row.notes ?? "",
        ]),
        summary: [`${rows.length} leadership assignment(s).`],
      };
    }

    case "services": {
      if (!hasPermissionAssignment(actor, ["services:manage", "services:review"])) forbidden();
      const requests = await prisma.serviceRequest.findMany({
        where: {
          ...(filters.from || filters.to ? dateFilter("createdAt", filters) : {}),
          ...(filters.status ? { status: filters.status as never } : {}),
          ...(filters.q
            ? {
                OR: [
                  { requesterName: { contains: filters.q, mode: "insensitive" as const } },
                  { requesterEmail: { contains: filters.q, mode: "insensitive" as const } },
                ],
              }
            : {}),
        },
        include: { serviceType: { include: { unit: true } } },
        orderBy: { createdAt: "desc" },
        take: MAX_EXPORT_ROWS,
      });
      return {
        title: "Service requests",
        columns: ["Created", "Requester", "Email", "Phone", "Organisation", "Service", "Unit", "Status", "Event date"],
        rows: requests.map((request) => [
          iso(request.createdAt),
          request.requesterName,
          request.requesterEmail,
          request.requesterPhone ?? "",
          request.externalOrg ?? "",
          request.serviceType.name,
          request.serviceType.unit.name,
          request.status,
          iso(request.eventDateTime),
        ]),
        summary: [`${requests.length} service request(s).`],
      };
    }

    case "units": {
      if (!hasPermissionAssignment(actor, ["units:manage"])) forbidden();
      const unitIds = unitIdsFor(actor, ["units:manage"]);
      const campusIds = campusIdsFor(actor, ["units:manage"]);
      const unrestricted = can(actor, "units:manage", {});
      const units = (await Promise.all((await exportDatabases(actor, filters.campusId)).map((db) => db.unit.findMany({
        where: {
          ...(filters.campusId ? { campusId: filters.campusId } : unrestricted ? {} : {
            OR: [
              { id: { in: unitIds.length ? unitIds : ["none"] } },
              { campusId: { in: campusIds.length ? campusIds : ["none"] } },
            ],
          }),
        },
        include: { campus: true, _count: { select: { memberships: true, programs: true } } },
        orderBy: [{ campus: { sortOrder: "asc" } }, { name: "asc" }],
      })))).flat().filter((unit, index, all) => all.findIndex((candidate) => candidate.id === unit.id && candidate.campusId === unit.campusId) === index);
      return {
        title: "Units report",
        columns: ["Unit", "Alias", "Head designation", "Campus", "Active", "Members", "Programs"],
        rows: units.map((unit) => [
          unit.name,
          unit.alias ?? "",
          unit.headDesignation,
          unit.campus.name,
          unit.isActive ? "Yes" : "No",
          unit._count.memberships,
          unit._count.programs,
        ]),
        summary: [
          `${new Set(units.map((unit) => unit.key)).size} unit type(s) across ${new Set(units.map((unit) => unit.campusId)).size} campus(es).`,
        ],
      };
    }

    case "families": {
      if (!hasPermissionAssignment(actor, ["families:manage"])) forbidden();
      const familyIds = familyIdsFor(actor, ["families:manage"]);
      const campusIds = campusIdsFor(actor, ["families:manage"]);
      const unrestricted = can(actor, "families:manage", {});
      const families = (await Promise.all((await exportDatabases(actor, filters.campusId)).map((db) => db.campusFamily.findMany({
        where: {
          ...(filters.campusId ? { campusId: filters.campusId } : unrestricted ? {} : {
            OR: [
              { id: { in: familyIds.length ? familyIds : ["none"] } },
              { campusId: { in: campusIds.length ? campusIds : ["none"] } },
            ],
          }),
        },
        include: { campus: true, identity: true, _count: { select: { memberships: true } } },
        orderBy: [{ campus: { sortOrder: "asc" } }, { academicLevel: "asc" }],
      })))).flat().filter((family, index, all) => all.findIndex((candidate) => candidate.id === family.id && candidate.campusId === family.campusId) === index);
      return {
        title: "Families report",
        columns: ["Family", "Level", "Campus", "Active", "Members"],
        rows: families.map((family) => [
          family.identity.name,
          `${family.academicLevel}L`,
          family.campus.name,
          family.isActive ? "Yes" : "No",
          family._count.memberships,
        ]),
        summary: [
          `${new Set(families.map((family) => family.familyIdentityId)).size} family forum(s) across ${new Set(families.map((family) => family.campusId)).size} campus(es).`,
        ],
      };
    }

    default:
      throw new ExportError("UNKNOWN_EXPORT_TYPE");
  }
}
