import { listMemberCompletions } from "@/modules/training/training.service";
import { isMobileResponse, mobileJson, requireMobileActor } from "@/lib/api/mobile";
import type { MobileCertificate } from "@nifes/contracts";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://nifesfutminna.com.ng").replace(/\/$/, "");
  const completions = await listMemberCompletions(session.actor.id);
  const certificates: MobileCertificate[] = completions.map((completion) => ({
    id: completion.id,
    title: completion.title,
    certificateCode: completion.certificateCode,
    completedAt: completion.completedAt.toISOString(),
    verifyUrl: `${base}/certificates/${encodeURIComponent(completion.certificateCode)}`,
  }));
  return mobileJson({ certificates });
}
