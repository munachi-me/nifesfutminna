import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";

/** Public external service request intake (spec 5.6). Zod-style validation. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "Invalid form" }, { status: 400 });
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const requesterName = get("requesterName");
  const requesterEmail = get("requesterEmail");
  const details = get("details");
  if (!requesterName || !requesterEmail || !details || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(requesterEmail)) {
    return Response.json({ error: "Name, valid email and details are required" }, { status: 422 });
  }

  const serviceType = await prisma.serviceType.findFirst({ where: { isActive: true } });
  if (!serviceType) return Response.json({ error: "Service intake is not yet configured" }, { status: 503 });

  const request = await prisma.serviceRequest.create({
    data: {
      serviceTypeId: serviceType.id,
      requesterName,
      requesterEmail,
      requesterPhone: get("requesterPhone") || null,
      externalOrg: get("externalOrg") || null,
      details,
      status: "SUBMITTED",
    },
  });
  await prisma.serviceRequestStatusHistory.create({
    data: { requestId: request.id, toStatus: "SUBMITTED" },
  });
  await recordAudit({ actorType: "SYSTEM", action: "service.request.submit", entityType: "ServiceRequest", entityId: request.id });
  return Response.json({ ok: true, requestId: request.id }, { status: 201 });
}
