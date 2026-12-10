import { bossoPrisma, getCampusPrisma, gkPrisma, prisma } from "@/lib/db/client";
import { runWithCampus } from "@/lib/db/campus-context";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import { can, type Actor } from "@/lib/rbac/authorize";
import { canTransitionServiceStatus, type ServiceStatus } from "./service-requests.rules";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";

export interface ServiceRequestInput {
  serviceTypeId?: string;
  serviceName?: string;
  campusId?: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string;
  externalOrg?: string;
  details: string;
  eventDateTime?: Date | null;
}

export function validateServiceRequest(input: ServiceRequestInput): string | null {
  if (!input.requesterName.trim()) return "NAME_REQUIRED";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.requesterEmail)) return "INVALID_EMAIL";
  if (!input.details.trim()) return "DETAILS_REQUIRED";
  if (input.details.length > 5000) return "DETAILS_TOO_LONG";
  if (input.eventDateTime && Number.isNaN(input.eventDateTime.getTime())) return "INVALID_EVENT_DATE";
  return null;
}

/** Public intake. External requesters do not need an account. */
export async function submitServiceRequest(input: ServiceRequestInput) {
  const error = validateServiceRequest(input);
  if (error) return { ok: false as const, reason: error };

  let campusKey: CampusKey | null = null;
  if (input.campusId) {
    const [gkCampus, bossoCampus] = await Promise.all([
      gkPrisma.campus.findUnique({ where: { id: input.campusId }, select: { key: true } }),
      bossoPrisma.campus.findUnique({ where: { id: input.campusId }, select: { key: true } }),
    ]);
    campusKey = normalizeCampusKey(gkCampus?.key) ?? normalizeCampusKey(bossoCampus?.key);
  }

  if (input.serviceTypeId) {
    const [gkService, bossoService] = await Promise.all([
      gkPrisma.serviceType.findUnique({ where: { id: input.serviceTypeId }, select: { id: true, unit: { select: { campus: { select: { key: true } } } } } }),
      bossoPrisma.serviceType.findUnique({ where: { id: input.serviceTypeId }, select: { id: true, unit: { select: { campus: { select: { key: true } } } } } }),
    ]);
    const found = gkService ?? bossoService;
    if (!found) return { ok: false as const, reason: "SERVICE_TYPE_NOT_FOUND" };
    campusKey = normalizeCampusKey(found.unit.campus.key) ?? campusKey;
  }

  if (!campusKey) return { ok: false as const, reason: "CAMPUS_REQUIRED" };

  return runWithCampus(campusKey, async () => {
    const db = getCampusPrisma(campusKey);
    let serviceType = input.serviceTypeId
      ? await db.serviceType.findUnique({ where: { id: input.serviceTypeId }, include: { unit: true } })
      : null;
    if (input.serviceTypeId && !serviceType) return { ok: false as const, reason: "SERVICE_TYPE_NOT_FOUND" };

    if (!serviceType && input.serviceName) {
      serviceType = await db.serviceType.findFirst({
        where: {
          name: input.serviceName.trim(),
          isActive: true,
          unit: { campusId: input.campusId },
        },
        include: { unit: true },
      });
      if (!serviceType) return { ok: false as const, reason: "SERVICE_NOT_AVAILABLE_FOR_CAMPUS" };
    }

    if (!serviceType) {
      serviceType = await db.serviceType.findFirst({ where: { isActive: true }, include: { unit: true } });
    }
    if (!serviceType) return { ok: false as const, reason: "SERVICE_INTAKE_NOT_CONFIGURED" };

    const request = await db.serviceRequest.create({
      data: {
        serviceTypeId: serviceType.id,
        requesterName: input.requesterName.trim(),
        requesterEmail: input.requesterEmail.trim().toLowerCase(),
        requesterPhone: input.requesterPhone?.trim() || null,
        externalOrg: input.externalOrg?.trim() || null,
        details: input.details.trim(),
        eventDateTime: input.eventDateTime ?? null,
        assignedUnitId: serviceType.unitId,
        status: "SUBMITTED",
        history: { create: { toStatus: "SUBMITTED", note: "Request submitted" } },
      },
    });
    await recordAudit({
      actorType: "SYSTEM",
      action: "service.request.submit",
      entityType: "ServiceRequest",
      entityId: request.id,
    });
    return { ok: true as const, requestId: request.id };
  });
}

function canReview(actor: Actor, request: { assignedUnitId: string | null; serviceType: { unitId: string; unit: { campusId: string } } }) {
  const unitId = request.assignedUnitId ?? request.serviceType.unitId;
  const campusId = request.serviceType.unit.campusId;
  return (
    can(actor, "services:review", { unitId }) ||
    can(actor, "services:review", { campusId }) ||
    can(actor, "services:manage", { campusId })
  );
}

export async function reviewServiceRequest(params: {
  actor: Actor;
  requestId: string;
  status: ServiceStatus;
  note?: string;
}) {
  const request = await prisma.serviceRequest.findUnique({
    where: { id: params.requestId },
    include: { serviceType: { include: { unit: true } } },
  });
  if (!request) return { ok: false as const, reason: "NOT_FOUND" };
  if (!canReview(params.actor, request)) return { ok: false as const, reason: "FORBIDDEN" };
  if (!canTransitionServiceStatus(request.status as ServiceStatus, params.status)) {
    return { ok: false as const, reason: "INVALID_TRANSITION" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.serviceRequest.update({
      where: { id: request.id },
      data: { status: params.status, assignedUnitId: request.assignedUnitId ?? request.serviceType.unitId },
    });
    await tx.serviceRequestStatusHistory.create({
      data: {
        requestId: request.id,
        fromStatus: request.status,
        toStatus: params.status,
        actorId: actorUserId(params.actor),
        note: params.note,
      },
    });
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "service.status",
    entityType: "ServiceRequest",
    entityId: request.id,
    before: { status: request.status },
    after: { status: params.status },
    reason: params.note,
  });

  // External requesters have no account; in-app notification only for members.
  if (request.createdById) {
    await notify({
      userId: request.createdById,
      title: `Service request ${params.status.toLowerCase().replaceAll("_", " ")}`,
      body: params.note ?? `Your request is now ${params.status.toLowerCase().replaceAll("_", " ")}.`,
      category: "SERVICE",
      email: true,
    });
  }
  return { ok: true as const };
}

export async function getServiceRequestForActor(actor: Actor, requestId: string) {
  const request = await prisma.serviceRequest.findUnique({
    where: { id: requestId },
    include: {
      serviceType: { include: { unit: { include: { campus: { select: { key: true, name: true } } } } } },
      history: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!request) return null;
  if (!canReview(actor, request)) return null;
  return request;
}

export async function listServiceRequestsForActor(actor: Actor, options: { campusKey?: string | null } = {}) {
  const campus = options.campusKey
    ? await prisma.campus.findUnique({ where: { key: options.campusKey.toUpperCase() }, select: { id: true } })
    : null;
  const campusFilter = options.campusKey
    ? { serviceType: { unit: { campusId: campus?.id ?? "none" } } }
    : {};

  if (can(actor, "services:manage", {})) {
    return prisma.serviceRequest.findMany({
      where: campusFilter,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { serviceType: { include: { unit: { include: { campus: { select: { key: true } } } } } }, history: true },
    });
  }
  const unitIds = actor.assignments
    .filter((a) => (a.scopeType === "UNIT" || a.scopeType === "CAMPUS") && a.permissions.includes("services:review"))
    .map((a) => a.unitId)
    .filter((id): id is string => Boolean(id));
  const campusIds = actor.assignments
    .filter((a) => a.scopeType === "CAMPUS" && a.campusId && (a.permissions.includes("services:review") || a.permissions.includes("services:manage")))
    .map((a) => a.campusId as string);
  return prisma.serviceRequest.findMany({
    where: {
      ...campusFilter,
      OR: [
        { assignedUnitId: { in: unitIds.length ? unitIds : ["none"] } },
        { serviceType: { unit: { campusId: { in: campusIds.length ? campusIds : ["none"] } } } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { serviceType: { include: { unit: { include: { campus: { select: { key: true } } } } } }, history: true },
  });
}
