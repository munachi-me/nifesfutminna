import { getCurrentActor } from "@/lib/auth/server";
import { checkInByToken } from "@/modules/attendance/attendance.service";

/** QR check-in endpoint: member scans the session's static QR code. */
export async function POST(req: Request) {
  const actor = await getCurrentActor();
  if (!actor) return Response.json({ error: "Authentication required" }, { status: 401 });
  if (actor.status !== "VERIFIED") return Response.json({ error: "Verified members only" }, { status: 403 });

  const body = (await req.json().catch(() => null)) as { token?: string } | null;
  if (!body?.token) return Response.json({ error: "Missing token" }, { status: 422 });

  const result = await checkInByToken({ actor, token: body.token });
  if (!result.ok) {
    const status = result.reason === "INVALID_TOKEN" ? 404 : 409;
    return Response.json({ error: result.reason }, { status });
  }
  return Response.json({ ok: true, recordId: result.recordId });
}
