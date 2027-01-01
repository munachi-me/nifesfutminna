import { prisma } from "@/lib/db/client";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function DELETE(request: Request, context: { params: Promise<{ deviceId: string }> }) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  const { deviceId } = await context.params;
  const result = await prisma.pushDevice.updateMany({
    where: { id: deviceId, userId: session.actor.id },
    data: { enabled: false },
  });
  if (result.count === 0) return mobileError("DEVICE_NOT_FOUND", 404);
  return mobileJson({ ok: true });
}
